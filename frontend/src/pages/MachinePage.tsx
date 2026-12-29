import { clsx } from 'clsx'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  ClipboardList,
  Code2,
  HardHat,
  LineChart,
  CirclePause,
  CirclePlay,
  Clock3,
  Cpu,
  Gauge,
  MapPin,
  Play,
  Radio,
  RotateCcw,
  Square,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  useClassifyDowntime,
  useMachine,
  useMachineAlarms,
  useMachineDowntimes,
  useMachineEvents,
  useMachineOeeHistory,
  useResetMachine,
  useSendCommand,
  useSession,
  useSessions,
  useStartSession,
} from '../api/queries'
import { DowntimeClassifier, type StopItem } from '../components/DowntimeClassifier'
import { LossPareto } from '../components/LossPareto'
import { BatchResult, MachineSteps } from '../components/MachineFlow'
import { RoleTabs, type RoleOption } from '../components/RoleTabs'
import { OeeFactorBar, OeeGauge } from '../components/OeeGauge'
import { EventFeed, type FeedEvent } from '../components/EventFeed'
import { OeeHistoryChart, TelemetryChart, VibrationChart } from '../components/charts'
import { useToast } from '../components/toast-context'
import { EmptyState, ErrorState, LoadingState, ProgressBar, StatRow, StatusPill } from '../components/ui'
import {
  faultProfiles,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatSeconds,
  machineTypeLabels,
  relativeTime,
  statusLabels,
} from '../lib/format'
import { useStoredState } from '../lib/useStoredState'
import {
  NOMINAL_PCT,
  PCT_OPTIONS,
  RA_LIMIT,
  SIMULATION_SPEEDS,
  partProgram,
  performanceAt,
  realCycleSeconds,
  relativeWear,
  roughnessAt,
  vibrationZone,
} from '../lib/process'
import { GcodeViewer } from '../components/lesson-widgets/GcodeViewer'
import { GuidedTour } from '../tutorial/GuidedTour'
import { cncMachineTour } from '../tutorial/tours'
import { useTour } from '../tutorial/useTour'
import { useRealtime } from '../realtime/realtime-context'

/** Presets run at nominal speed; the batch size is derived from the real cycle at that speed. */
const quickConfigs = [
  { label: 'First batch', faultProfile: 'none', faultText: 'no faults', plannedMinutes: 4 },
  { label: 'Breakdown drill', faultProfile: 'breakdown', faultText: 'worn tool', plannedMinutes: 6 },
  { label: 'Quality control', faultProfile: 'quality-drift', faultText: 'quality drift', plannedMinutes: 10 },
  { label: 'Maintenance', faultProfile: 'planned-maintenance', faultText: 'planned stop', plannedMinutes: 5 },
]

const piecesThatFit = (minutes: number, cycleSeconds: number) =>
  Math.max(4, Math.floor((minutes * 60) / Math.max(1, cycleSeconds)))

// Stops and tool changes also take time, so presets leave ~10 % headroom to finish within the window.
const presetPieces = (minutes: number, cycleSeconds: number) => Math.max(4, Math.floor(piecesThatFit(minutes, cycleSeconds) * 0.9))

type MachineRole = 'operator' | 'supervisor' | 'engineer'

const machineRoles: RoleOption<MachineRole>[] = [
  {
    id: 'operator',
    label: 'Operator',
    icon: HardHat,
    description: 'The screen at the machine: launch the batch, control it and record why it stops.',
  },
  {
    id: 'supervisor',
    label: 'Supervisor',
    icon: LineChart,
    description: 'The plant dashboard: OEE, losses by reason and the trend, to decide what to improve.',
  },
  {
    id: 'engineer',
    label: 'Engineer',
    icon: Code2,
    description: 'The technical view: telemetry, events, MQTT integration and machine maintenance.',
  },
]

function readStored(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const severityLabels: Record<string, string> = {
  Info: 'Info',
  Warning: 'Warning',
  Critical: 'Critical',
}

export function MachinePage() {
  const { machineId = '' } = useParams()
  const machineQuery = useMachine(machineId)
  const eventsQuery = useMachineEvents(machineId)
  const alarmsQuery = useMachineAlarms(machineId)
  const historyQuery = useMachineOeeHistory(machineId)
  const startSession = useStartSession(machineId)
  const resetMachine = useResetMachine(machineId)
  const toast = useToast()
  const realtime = useRealtime()

  const machine = machineQuery.data
  const session = machine?.activeSession ?? null
  const sendCommand = useSendCommand(session?.id ?? '')

  // Null until the learner picks a size: the default is then derived from the real cycle so it always fits.
  const [chosenTarget, setTargetCount] = useState<number | null>(null)
  const [plannedMinutes, setPlannedMinutes] = useState(4)
  const [faultProfile, setFaultProfile] = useState('none')
  const [cuttingSpeedPct, setCuttingSpeedPct] = useState<number>(NOMINAL_PCT)
  const [feedPct, setFeedPct] = useState<number>(NOMINAL_PCT)
  const [simulationSpeed, setSimulationSpeed] = useState<number>(1)
  const [showProgram, setShowProgram] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const tour = useTour(cncMachineTour.id)
  const [role, setRole] = useStoredState<MachineRole>('simulab.machine-role', 'operator', ['operator', 'supervisor', 'engineer'])

  const downtimesQuery = useMachineDowntimes(machineId)
  const classifyDowntime = useClassifyDowntime(machineId)
  const stopItems: StopItem[] = (downtimesQuery.data ?? []).map((downtime) => ({
    id: downtime.id,
    systemReason: downtime.systemReason,
    durationSeconds: downtime.durationSeconds,
    isOpen: downtime.isOpen,
    reasonCode: downtime.reasonCode,
    suggestedCode: downtime.suggestedCode,
    canClassify: downtime.canClassify,
  }))
  // Like a real MES, reason entry is mandatory for the batch this operator launched here; older history (seed
  // data, other people's runs) shows up as "Unclassified" for the supervisor instead of blocking work.
  // The batch id is remembered per machine so reloading the page does not skip the rule.
  const lastBatchKey = `simulab.last-batch.${machineId}`
  const [lastBatch, setLastBatch] = useState(() => ({ machineId, sessionId: readStored(lastBatchKey) }))
  if (lastBatch.machineId !== machineId) setLastBatch({ machineId, sessionId: readStored(lastBatchKey) })
  const rememberBatch = (sessionId: string) => {
    setLastBatch({ machineId, sessionId })
    try {
      localStorage.setItem(lastBatchKey, sessionId)
    } catch {
      // Storage unavailable: the rule still applies until the page is reloaded.
    }
  }
  const operatorStops = stopItems.filter(
    (_, index) => lastBatch.sessionId !== null && (downtimesQuery.data ?? [])[index]?.sessionId === lastBatch.sessionId,
  )
  const pendingStops = operatorStops.filter((item) => !item.isOpen && !item.reasonCode)

  // Remember the session that just ended so the page can show its result (step 3) instead of a blank form.
  const [trackedSessionId, setTrackedSessionId] = useState<string | null>(null)
  const [finishedSessionId, setFinishedSessionId] = useState<string | null>(null)
  const currentSessionId = session?.id ?? null
  const queryClient = useQueryClient()
  if (currentSessionId !== trackedSessionId) {
    setFinishedSessionId(currentSessionId ? null : trackedSessionId)
    setTrackedSessionId(currentSessionId)
  }
  // The final OEE snapshot is written when the batch closes; refetch history so charts and KPIs include it.
  const previousSessionRef = useRef<string | null>(null)
  useEffect(() => {
    if (previousSessionRef.current && !currentSessionId) {
      void queryClient.invalidateQueries({ queryKey: ['machines', machineId, 'oee-history'] })
      void queryClient.invalidateQueries({ queryKey: ['simulations'] })
    }
    previousSessionRef.current = currentSessionId
  }, [currentSessionId, machineId, queryClient])
  const phase: 1 | 2 | 3 = session ? 2 : finishedSessionId ? 3 : 1

  function applyQuickConfig(config: { targetCount: number; plannedMinutes: number; faultProfile: string }) {
    setTargetCount(config.targetCount)
    setPlannedMinutes(config.plannedMinutes)
    setFaultProfile(config.faultProfile)
    setCuttingSpeedPct(NOMINAL_PCT)
    setFeedPct(NOMINAL_PCT)
  }

  const events = useMemo<FeedEvent[]>(() => {
    const code = machine?.code
    const live = realtime.events
      .filter((event) => !code || event.machineCode === code)
      .map((event) => ({
        eventId: event.eventId,
        machineCode: event.machineCode,
        type: event.type,
        occurredAt: event.occurredAt,
        data: event.data,
      }))

    const stored = (eventsQuery.data ?? []).map<FeedEvent>((event) => ({
      eventId: event.eventId,
      machineCode: code,
      type: event.type,
      occurredAt: event.occurredAt,
      data: event.data,
    }))

    const seen = new Set<string>()
    return [...live, ...stored]
      .filter((event) => {
        if (seen.has(event.eventId)) return false
        seen.add(event.eventId)
        return true
      })
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(0, 60)
  }, [realtime.events, eventsQuery.data, machine?.code])

  const samples = realtime.telemetry[machineId] ?? []
  const latest = samples.length > 0 ? samples[samples.length - 1] : null
  const history = historyQuery.data ?? []
  const lastSnapshot = history.length > 0 ? history[history.length - 1] : null
  // Supervisor headline: live OEE while producing, otherwise the closing figures of the last finished batch.
  const sessionsQuery = useSessions()
  const lastFinishedId = (sessionsQuery.data ?? []).find((item) => item.machineId === machineId && !item.isActive)?.id ?? ''
  const lastFinished = useSession(lastFinishedId)
  const oee = machine?.liveOee ?? lastFinished.data?.oee ?? lastSnapshot?.metrics ?? null
  const alarms = alarmsQuery.data ?? []

  if (machineQuery.isLoading) {
    return <LoadingState label="Syncing the machine…" />
  }

  if (machineQuery.isError || !machine) {
    return (
      <ErrorState
        title="Machine not available"
        message={machineQuery.error instanceof Error ? machineQuery.error.message : undefined}
        onRetry={() => void machineQuery.refetch()}
      />
    )
  }

  function handleStart(event: FormEvent) {
    event.preventDefault()
    if (pendingStops.length > 0) {
      toast.push('Classify the pending stops first', { tone: 'error' })
      return
    }
    startSession.mutate(
      { targetCount, plannedMinutes, faultProfile, cuttingSpeedPct, feedPct, simulationSpeed },
      {
        onSuccess: (value) => {
          rememberBatch(value.id)
          toast.push('Session started', {
            tone: 'success',
            description: `${value.machineName} will produce ${formatNumber(targetCount)} parts at Vc ${cuttingSpeedPct} % and f ${feedPct} % · ${
              faultProfiles.find((profile) => profile.value === faultProfile)?.label ?? faultProfile
            }.`,
          })
        },
        onError: (error) =>
          toast.push('Could not start the session', {
            tone: 'error',
            description: error instanceof Error ? error.message : undefined,
          }),
      },
    )
  }

  function handleCommand(command: 'pause' | 'resume' | 'stop' | 'tool-change') {
    if (command === 'stop' && !window.confirm('Stop the current session? The production order will be closed.')) {
      return
    }

    sendCommand.mutate(command, {
      onSuccess: (result) => toast.push(result.message, { tone: 'info' }),
      onError: (error) =>
        toast.push('Could not apply the command', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  function handleReset() {
    if (!window.confirm('Resetting the machine will stop the active session and clear the alarms. Continue?')) {
      return
    }

    resetMachine.mutate(undefined, {
      onSuccess: (result) =>
        toast.push('Machine reset', { tone: 'success', description: result.status }),
      onError: (error) =>
        toast.push('Could not reset the machine', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  function handleClassify(downtimeId: string, reasonCode: string) {
    classifyDowntime.mutate(
      { downtimeId, reasonCode },
      {
        onError: (error) =>
          toast.push('Could not save the reason', {
            tone: 'error',
            description: error instanceof Error ? error.message : undefined,
          }),
      },
    )
  }

  const profileMeta = faultProfiles.find((profile) => profile.value === (session?.faultProfile ?? faultProfile))
  const plannedCycle = realCycleSeconds(machine.idealCycleTimeSeconds, cuttingSpeedPct, feedPct)
  const targetCount = chosenTarget ?? presetPieces(plannedMinutes, plannedCycle)
  const program = partProgram(machine.type, cuttingSpeedPct, feedPct)
  const roughness = roughnessAt(feedPct)
  const fits = piecesThatFit(plannedMinutes, plannedCycle)
  const zone = vibrationZone(latest?.vibrationMmS)
  const cutting = machine.state === 'Running'

  const startPanel = (
    <section className="panel overflow-hidden">
      <div className="border-b border-white/[0.05] px-5 py-4">
        <p className="eyebrow">New production</p>
        <h2 className="mt-1 text-lg font-semibold text-mist-50">Launch a simulation session</h2>
        <p className="mt-1 text-xs text-mist-500">
          The machine is idle. Configure the batch and choose a fault profile to practise responding to
          incidents.
        </p>
      </div>

      <form className="space-y-6 p-5" onSubmit={handleStart}>
        <div>
          <p className="mb-2 text-xs font-semibold text-mist-300">Quick setups</p>
          <div className="flex flex-wrap gap-2">
            {quickConfigs.map((preset) => {
              const config = {
                ...preset,
                targetCount: presetPieces(
                  preset.plannedMinutes,
                  realCycleSeconds(machine.idealCycleTimeSeconds, NOMINAL_PCT, NOMINAL_PCT),
                ),
              }
              const description = `${config.targetCount} parts · ${config.plannedMinutes} min · ${config.faultText}`
              const active =
                config.targetCount === targetCount &&
                config.plannedMinutes === plannedMinutes &&
                config.faultProfile === faultProfile &&
                cuttingSpeedPct === NOMINAL_PCT &&
                feedPct === NOMINAL_PCT
              return (
                <button
                  key={config.label}
                  type="button"
                  title={description}
                  onClick={() => applyQuickConfig(config)}
                  className={clsx(
                    'rounded-xl border px-3 py-2 text-left transition',
                    active
                      ? 'border-glow/40 bg-glow/10'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]',
                  )}
                >
                  <span className={clsx('block text-xs font-semibold', active ? 'text-glow-soft' : 'text-mist-100')}>
                    {config.label}
                  </span>
                  <span className="block text-xs text-mist-500">{description}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold text-mist-300">Cutting parameters (% of the catalogue nominal value)</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <PctPicker label="Cutting speed (Vc)" value={cuttingSpeedPct} onChange={setCuttingSpeedPct} />
            <PctPicker label="Feed (f)" value={feedPct} onChange={setFeedPct} />
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <PlanStat label="Real cycle" value={formatSeconds(plannedCycle)} />
            <PlanStat label="Max performance" value={`${(performanceAt(cuttingSpeedPct, feedPct) * 100).toFixed(0)} %`} />
            <PlanStat
              label="Wear per part"
              value={`×${relativeWear(cuttingSpeedPct, feedPct).toFixed(2)}`}
              tone={relativeWear(cuttingSpeedPct, feedPct) > 1.6 ? 'text-amber-300' : undefined}
            />
            <PlanStat
              label={`Expected Ra (max. ${RA_LIMIT.toLocaleString('en-US')})`}
              value={`${roughness.toLocaleString('en-US', { maximumFractionDigits: 1 })} µm`}
              tone={roughness > RA_LIMIT * 0.95 ? 'text-rose-300' : undefined}
            />
          </dl>
          <p className="text-xs leading-5 text-mist-500">
            The OEE ideal cycle matches Vc and f at 130 %. Speed wears the tool a lot (∝ Vc³); feed, only a little (∝ f),
            but it worsens the finish (Ra ∝ f²): at 130 % the drawing's Ra is exceeded and rejects appear.
          </p>
          <button type="button" className="text-xs font-semibold text-glow-soft hover:underline" onClick={() => setShowProgram((v) => !v)}>
            {showProgram ? 'Hide the part program' : 'See the part program with these parameters'}
          </button>
          {showProgram ? (
            <GcodeViewer
              key={program.program}
              initialProgram={program.program}
              readOnly
              hideTime
              caption={`Part program · ${program.summary}`}
            />
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-mist-300">Simulation speed</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Simulation speed">
            {SIMULATION_SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                role="radio"
                aria-checked={simulationSpeed === speed}
                onClick={() => setSimulationSpeed(speed)}
                className={clsx(
                  'rounded-lg border px-3 py-1.5 font-mono text-xs transition',
                  simulationSpeed === speed
                    ? 'border-glow/40 bg-glow/10 text-glow-soft'
                    : 'border-white/10 bg-white/[0.02] text-mist-500 hover:text-mist-300',
                )}
              >
                ×{speed}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-mist-500">
            Speeds up the plant clock. OEE is measured in simulated time, so the result is the same; at ×10 you will have
            less time to react to vibration.
          </p>
        </div>

        {showAdvanced ? (
      <>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="target-count" className="mb-2 block text-xs font-semibold text-mist-300">
                  Target parts
                </label>
                <input
                  id="target-count"
                  type="number"
                  min={4}
                  max={500}
                  className="field font-mono"
                  value={targetCount}
                  onChange={(event) => setTargetCount(Number(event.target.value))}
                />
                <div className="mt-2 flex gap-1.5">
                  {[10, 24, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={clsx(
                        'rounded-lg border px-2.5 py-1 font-mono text-xs transition',
                        targetCount === preset
                          ? 'border-glow/40 bg-glow/10 text-glow-soft'
                          : 'border-white/10 bg-white/[0.02] text-mist-500 hover:text-mist-300',
                      )}
                      onClick={() => setTargetCount(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="planned-minutes" className="mb-2 block text-xs font-semibold text-mist-300">
                  Planned batch duration
                </label>
                <select
                  id="planned-minutes"
                  className="field"
                  value={plannedMinutes}
                  onChange={(event) => setPlannedMinutes(Number(event.target.value))}
                >
                  {[2, 5, 10, 15, 30].map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-mist-500">
                  With a real cycle of {formatSeconds(plannedCycle)} about{' '}
                  <span className="font-mono text-mist-300">{fits}</span> parts fit without stops.
                  {targetCount > fits
                    ? ' The batch does not fit: when the window runs out the order will close incomplete. Extend the duration or raise the speed.'
                    : targetCount > fits * 0.9
                      ? ' Tight margin: a stop or a tool change could leave the batch unfinished.'
                      : ' There is room for stops. If the order finishes early, the machine is freed: OEE is measured over the time the order occupies it.'}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-mist-300">Fault profile</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {faultProfiles.map((profile) => {
                  const selected = faultProfile === profile.value
                  return (
                    <button
                      key={profile.value}
                      type="button"
                      onClick={() => setFaultProfile(profile.value)}
                      className={clsx(
                        'rounded-xl border p-3 text-left transition',
                        selected
                          ? 'border-glow/40 bg-glow/[0.07]'
                          : 'border-white/[0.07] bg-white/[0.015] hover:border-white/15 hover:bg-white/[0.04]',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={clsx('text-xs font-semibold', selected ? 'text-glow-soft' : 'text-mist-100')}>
                          {profile.label}
                        </span>
                        <span
                          className={clsx(
                            'size-3.5 rounded-full border',
                            selected ? 'border-glow bg-glow' : 'border-white/20',
                          )}
                        />
                      </div>
                      <p className="mt-1 text-xs leading-4 text-mist-500">{profile.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>

    
      </>
    ) : (
      <button type="button" className="text-xs font-semibold text-glow-soft hover:underline" onClick={() => setShowAdvanced(true)}>
        Advanced setup (parts, duration and fault profile)
      </button>
    )}

    {startSession.isError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/[0.06] px-3.5 py-2.5 text-xs text-rose-200">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            {startSession.error instanceof Error
              ? startSession.error.message
              : 'Could not start the session.'}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
          <p className="max-w-md text-xs text-mist-500">
            Will launch:{' '}
            <span className="font-mono text-mist-300">
              {targetCount} parts · {plannedMinutes} min · Vc {cuttingSpeedPct} % · f {feedPct} % · ×{simulationSpeed}
            </span>{' '}
            ·{' '}
            {faultProfiles.find((profile) => profile.value === faultProfile)?.label}
            {targetCount > fits ? (
              <span className="mt-1 block text-amber-200">
                {targetCount} parts do not fit in {plannedMinutes} min (about {fits} without stops): the order will close incomplete.
              </span>
            ) : null}
            {pendingStops.length > 0 ? (
              <span className="mt-1 block text-amber-200">
                Before a new batch, classify the {pendingStops.length} pending stops of the previous batch.
              </span>
            ) : null}
          </p>
          <button type="submit" className="btn-primary" disabled={startSession.isPending || pendingStops.length > 0}>
            <Play className="size-4" />
            {startSession.isPending ? 'Starting…' : 'Start production'}
          </button>
        </div>
      </form>
    </section>
  )

  const historyPanel = (
  <section className="panel overflow-hidden">
    <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
      <div>
        <p className="eyebrow">Trend</p>
        <h2 className="mt-1 text-lg font-semibold text-mist-50">OEE history</h2>
      </div>
      <span className="chip border-white/10 bg-white/[0.03] text-mist-500">
        <Gauge className="size-3.5" />
        {history.length} snapshots
      </span>
    </div>
    <div className="p-4">
      {historyQuery.isLoading ? (
        <p className="py-10 text-center text-sm text-mist-500">Loading history…</p>
      ) : history.length === 0 ? (
        <EmptyState
          title="No history yet"
          description="When a session ends, an OEE snapshot will be saved so you can analyse the trend."
          icon={<Gauge className="size-5" />}
        />
      ) : (
        <OeeHistoryChart snapshots={history} />
      )}
    </div>
  </section>
  )

  const eventsPanel = (
  <section className="panel overflow-hidden">
    <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
      <div>
        <p className="eyebrow">Traceability</p>
        <h2 className="mt-1 text-lg font-semibold text-mist-50">Event stream</h2>
      </div>
      <span className="chip border-white/10 bg-white/[0.03] text-mist-500">
        <Radio className="size-3.5" />
        {events.length} eventos
      </span>
    </div>
    <div className="max-h-[460px] overflow-y-auto px-5">
      <EventFeed events={events} />
    </div>
  </section>
  )

  const techPanel = (
  <section className="panel p-5">
    <div className="flex items-center gap-2">
      <Cpu className="size-4 text-glow-soft" />
      <h2 className="text-sm font-semibold text-mist-100">Technical sheet</h2>
    </div>
    <div className="mt-3">
      <StatRow label="Code" value={machine.code} />
      <StatRow label="Type" value={machineTypeLabels[machine.type] ?? machine.type} />
      <StatRow label="Controller" value={machine.controller} />
      <StatRow label="Axes" value={machine.axisCount} />
      <StatRow label="Ideal cycle (Vc and f at 130 %)" value={formatSeconds(machine.idealCycleTimeSeconds)} />
      <StatRow label="Cycle at nominal values" value={formatSeconds(realCycleSeconds(machine.idealCycleTimeSeconds, NOMINAL_PCT, NOMINAL_PCT))} />
      <StatRow label="Location" value={machine.location} />
    </div>
    <p className="mt-3 border-t border-white/[0.05] pt-3 text-xs leading-5 text-mist-500">{machine.description}</p>
  </section>
  )

  const telemetryPanel = (
  <section className="panel p-5">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Activity className="size-4 text-glow-soft" />
        <h2 className="text-sm font-semibold text-mist-100">Telemetry</h2>
      </div>
      <span
        className={clsx(
          'size-1.5 rounded-full',
          realtime.connected ? 'bg-emerald-400 motion-safe:animate-pulse' : 'bg-mist-700',
        )}
      />
    </div>

    <div className="mt-3 grid grid-cols-2 gap-2">
      <TelemetryTile label="Spindle" value={latest?.spindleRpm != null ? `${formatNumber(latest.spindleRpm)} rpm` : '—'} />
      <TelemetryTile label="Load" value={latest?.loadPct != null ? `${latest.loadPct.toFixed(0)}%` : '—'} />
      <TelemetryTile
        label="Temperature"
        value={latest?.temperatureC != null ? `${latest.temperatureC.toFixed(1)} °C` : '—'}
      />
      <TelemetryTile
        label="Vibration"
        value={latest?.vibrationMmS != null ? `${latest.vibrationMmS.toFixed(2)} mm/s` : '—'}
        hint={zone?.label}
        hintTone={zone?.tone}
      />
      <TelemetryTile
        label="Parts since change"
        value={latest?.partsSinceToolChange != null ? formatNumber(latest.partsSinceToolChange) : '—'}
      />
      <TelemetryTile label="Tool changes" value={session ? formatNumber(session.toolChanges) : '—'} />
    </div>

    <div className="mt-3">
      {samples.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-mist-500">
          Waiting for telemetry samples from the simulator…
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-xs text-mist-500">Spindle vibration (mm/s RMS) and ISO 10816-1 zones</p>
            <VibrationChart samples={samples} />
          </div>
          <div>
            <p className="mb-1 text-xs text-mist-500">Load (%) and temperature (°C)</p>
            <TelemetryChart samples={samples} />
          </div>
        </div>
      )}
    </div>
  </section>
  )

  const alarmsPanel = (
  <section className="panel overflow-hidden">
    <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
      <div className="flex items-center gap-2">
        <TriangleAlert className="size-4 text-rose-300" />
        <h2 className="text-sm font-semibold text-mist-100">Alarms</h2>
      </div>
      <span className="font-mono text-xs text-mist-500">{alarms.length}</span>
    </div>

    {alarmsQuery.isLoading ? (
      <p className="px-5 py-8 text-center text-sm text-mist-500">Loading alarms…</p>
    ) : alarms.length === 0 ? (
      <p className="px-5 py-8 text-center text-xs text-mist-500">No alarms recorded.</p>
    ) : (
      <ul className="divide-y divide-white/[0.05]">
        {alarms.slice(0, 8).map((alarm) => (
          <li key={alarm.id} className="px-5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-mist-500">{alarm.code}</span>
              <StatusPill
                status={alarm.severity}
                label={severityLabels[alarm.severity] ?? alarm.severity}
              />
            </div>
            <p className="mt-1 text-xs text-mist-300">{alarm.message}</p>
            <p className="mt-1 font-mono text-xs text-mist-500">
              {formatDateTime(alarm.raisedAt)}
              {alarm.clearedAt ? ` → ${formatDateTime(alarm.clearedAt)}` : ' · active'}
            </p>
          </li>
        ))}
      </ul>
    )}
  </section>
  )

  // Operator: only what is needed at the machine — the order, its progress and big controls.
  const operatorRunPanel = session ? (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
        <div>
          <p className="eyebrow">Step 2 · Produce</p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-mist-50">
            Current order
            <StatusPill status={session.status} label={statusLabels[session.status] ?? session.status} />
          </h2>
          <p className="mt-1 text-xs text-mist-500">
            {session.plannedMinutes} min planned · Vc {session.cuttingSpeedPct} % · f {session.feedPct} % · ×
            {session.simulationSpeed} ·{' '}
            {profileMeta?.label ?? session.faultProfile}
          </p>
        </div>
      </div>
      <div className="space-y-5 p-5">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Produced</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-mist-50">
              {formatNumber(session.totalCount)}
              <span className="text-base text-mist-500">/{formatNumber(session.targetCount)}</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Good</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-emerald-300">{formatNumber(session.goodCount)}</p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Scrap</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-rose-300">{formatNumber(session.scrapCount)}</p>
          </div>
        </div>
        <ProgressBar value={session.progressPercent} tone={session.status === 'Paused' ? 'amber' : 'glow'} showLabel />
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-mist-100">Tool condition</p>
              <p className="mt-0.5 text-xs text-mist-500">
                What the operator sees on the panel: vibration, load and the tool-life counter.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => handleCommand('tool-change')}
              disabled={sendCommand.isPending || session.status !== 'Running' || !cutting}
              title={cutting ? 'A stop of about 8 s to change the tool' : 'Available while the machine is cutting'}
            >
              <Wrench className="size-4" /> Change tool
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <TelemetryTile
              label="Vibration"
              value={latest?.vibrationMmS != null ? `${latest.vibrationMmS.toFixed(2)} mm/s` : '—'}
              hint={zone?.label}
              hintTone={zone?.tone}
            />
            <TelemetryTile label="Load" value={latest?.loadPct != null ? `${latest.loadPct.toFixed(0)} %` : '—'} />
            <TelemetryTile
              label="Parts with this tool"
              value={latest?.partsSinceToolChange != null ? formatNumber(latest.partsSinceToolChange) : '—'}
            />
            <TelemetryTile label="Changes" value={formatNumber(session.toolChanges)} />
          </div>
          {samples.length > 1 ? (
            <div className="mt-3">
              <VibrationChart samples={samples} compact />
            </div>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {session.status === 'Paused' ? (
            <button
              type="button"
              className="btn-primary justify-center py-3 text-base"
              onClick={() => handleCommand('resume')}
              disabled={sendCommand.isPending}
            >
              <CirclePlay className="size-5" /> Resume
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary justify-center py-3 text-base"
              onClick={() => handleCommand('pause')}
              disabled={sendCommand.isPending}
            >
              <CirclePause className="size-5" /> Pause
            </button>
          )}
          <button
            type="button"
            className="btn-danger justify-center py-3 text-base"
            onClick={() => handleCommand('stop')}
            disabled={sendCommand.isPending}
          >
            <Square className="size-5" /> Stop order
          </button>
        </div>
      </div>
    </section>
  ) : null

  // Supervisor: efficiency of the running batch, or of the last one when the machine is idle.
  const oeePanel = (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
        <div>
          <p className="eyebrow">{session ? 'Current batch' : 'Last batch'}</p>
          <h2 className="mt-1 text-lg font-semibold text-mist-50">Efficiency (OEE)</h2>
        </div>
        {session ? (
          <span className="text-xs text-mist-500">
            {formatNumber(session.totalCount)} / {formatNumber(session.targetCount)} parts
          </span>
        ) : null}
      </div>
      {oee ? (
        <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
          <OeeGauge value={oee.oeePct} size={150} label="OEE" sublabel={machine.code} />
          <div className="space-y-4">
            <OeeFactorBar
              label="Availability"
              value={oee.availabilityPct}
              hint={`${formatDuration(oee.unplannedDowntimeSeconds)} of unplanned downtime`}
            />
            <OeeFactorBar
              label="Performance"
              value={oee.performancePct}
              hint={`${formatDuration(oee.operatingSeconds)} operating · ideal cycle ${formatSeconds(oee.idealCycleTimeSeconds)}`}
            />
            <OeeFactorBar
              label="Quality"
              value={oee.qualityPct}
              hint={`${formatNumber(oee.goodCount)} good of ${formatNumber(oee.totalCount)}`}
            />
          </div>
        </div>
      ) : (
        <p className="p-5 text-sm text-mist-500">No batches on this machine yet.</p>
      )}
      {pendingStops.length > 0 ? (
        <p className="flex items-center gap-2 border-t border-white/[0.05] px-5 py-3 text-xs text-amber-200">
          <ClipboardList className="size-3.5" />
          There are {pendingStops.length} stops without a reason: the operator must classify them for the analysis to be reliable.
        </p>
      ) : null}
    </section>
  )

  // Engineer: how this machine is wired into the platform, plus maintenance actions.
  const integrationPanel = (
    <section className="panel p-5">
      <div className="flex items-center gap-2">
        <Radio className="size-4 text-glow-soft" />
        <h2 className="text-sm font-semibold text-mist-100">Integration</h2>
      </div>
      <p className="mt-3 text-xs text-mist-500">MQTT topics of this machine</p>
      <code className="mt-1 block rounded-lg border border-white/10 bg-ink-950 px-3 py-2 font-mono text-xs text-glow-soft">
        cnc/{machine.code}/events
      </code>
      <code className="mt-1 block rounded-lg border border-white/10 bg-ink-950 px-3 py-2 font-mono text-xs text-amber-200">
        cnc/{machine.code}/commands
      </code>
      <Link to="/lab" className="btn-secondary mt-3 w-full justify-center">
        See the pipeline in the lab <ArrowRight className="size-4" />
      </Link>
      <div className="mt-4 border-t border-white/[0.05] pt-4">
        <p className="text-xs text-mist-500">Maintenance: stops the active session and clears the alarms.</p>
        <button type="button" className="btn-secondary mt-2 w-full justify-center" onClick={handleReset} disabled={resetMachine.isPending}>
          <RotateCcw className="size-4" />
          {resetMachine.isPending ? 'Resetting…' : 'Reset machine'}
        </button>
      </div>
    </section>
  )

  return (
    <div className="space-y-5">
      {tour.active ? (
        <GuidedTour
          tour={cncMachineTour}
          onStepChange={(step) => {
            if (step.role) setRole(step.role as MachineRole)
          }}
          onClose={tour.close}
        />
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/machines"
          className="inline-flex items-center gap-2 text-xs font-medium text-mist-500 hover:text-mist-100"
        >
          <ArrowLeft className="size-3.5" />
          All machines
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary" onClick={tour.start}>
            <CircleHelp className="size-4" /> Tutorial
          </button>
          <span
            className={clsx(
              'chip',
              realtime.connected
                ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                : 'border-white/10 bg-white/[0.04] text-mist-500',
            )}
          >
            <Radio className={clsx('size-3', realtime.connected && 'motion-safe:animate-pulse')} />
            {realtime.connected ? 'SignalR live' : 'No live connection'}
          </span>
        </div>
      </div>

      <header data-tour="machine-header" className="panel relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-glow/[0.08] blur-3xl" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex size-14 items-center justify-center rounded-2xl border border-glow/20 bg-glow/[0.06] text-glow-soft">
              <Cpu className="size-7" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs uppercase tracking-[0.22em] text-mist-500">{machine.code}</span>
                <StatusPill status={machine.state} label={statusLabels[machine.state] ?? machine.state} />
              </div>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-mist-50">{machine.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-mist-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" />
                  {machine.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wrench className="size-3" />
                  {machine.controller}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="size-3" />
                  Ideal cycle {formatSeconds(machine.idealCycleTimeSeconds)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="eyebrow">Last event</p>
              <p className="mt-1 font-mono text-xs text-mist-300">{relativeTime(machine.lastEventAt)}</p>
            </div>
            {alarms.length > 0 ? (
              <span className="chip border-rose-400/25 bg-rose-400/10 text-rose-300">
                <TriangleAlert className="size-3.5" />
                {alarms.filter((alarm) => alarm.active).length} active
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <div data-tour="role-tabs">
        <RoleTabs roles={machineRoles} value={role} onChange={setRole} />
      </div>

      {role === 'operator' ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <div data-tour="machine-steps">
              <MachineSteps phase={phase} />
            </div>

            {!session && finishedSessionId ? (
              <BatchResult sessionId={finishedSessionId} onDismiss={() => setFinishedSessionId(null)} />
            ) : null}

            <div data-tour="production">{session ? operatorRunPanel : startPanel}</div>

            <div data-tour="downtime-reasons">
              <DowntimeClassifier
                items={operatorStops}
                pending={classifyDowntime.isPending}
                onClassify={handleClassify}
              />
            </div>
          </div>
          <aside className="space-y-5">
            <div data-tour="alarms">{alarmsPanel}</div>
          </aside>
        </div>
      ) : null}

      {role === 'supervisor' ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <div data-tour="oee-panel">{oeePanel}</div>
            <section data-tour="loss-pareto" className="panel p-5">
              <p className="eyebrow">Availability losses</p>
              <h2 className="mb-4 mt-1 text-lg font-semibold text-mist-50">Stopped time by reason</h2>
              <LossPareto items={stopItems} />
            </section>
            <div data-tour="oee-history">{historyPanel}</div>
          </div>
          <aside className="space-y-5">
            <div data-tour="alarms">{alarmsPanel}</div>
          </aside>
        </div>
      ) : null}

      {role === 'engineer' ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <div data-tour="telemetry">{telemetryPanel}</div>
            <div data-tour="event-flow">{eventsPanel}</div>
          </div>
          <aside className="space-y-5">
            {session ? (
              <section className="panel p-4">
                <GcodeViewer
                  key={`${session.id}-${session.cuttingSpeedPct}-${session.feedPct}`}
                  initialProgram={partProgram(machine.type, session.cuttingSpeedPct, session.feedPct).program}
                  readOnly
                  hideTime
                  caption={`Running program · ${partProgram(machine.type, session.cuttingSpeedPct, session.feedPct).summary}`}
                />
              </section>
            ) : null}
            <div data-tour="integration">{integrationPanel}</div>
            <div data-tour="tech-sheet">{techPanel}</div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}

function PctPicker({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-xs text-mist-500">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {PCT_OPTIONS.map((pct) => (
          <button
            key={pct}
            type="button"
            role="radio"
            aria-checked={value === pct}
            onClick={() => onChange(pct)}
            className={clsx(
              'rounded-lg border px-2.5 py-1.5 font-mono text-xs transition',
              value === pct
                ? 'border-glow/40 bg-glow/10 text-glow-soft'
                : 'border-white/10 bg-white/[0.02] text-mist-500 hover:text-mist-300',
            )}
          >
            {pct} %
          </button>
        ))}
      </div>
    </div>
  )
}

function PlanStat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
      <dt className="text-xs text-mist-500">{label}</dt>
      <dd className={clsx('mt-0.5 font-mono text-sm', tone ?? 'text-mist-100')}>{value}</dd>
    </div>
  )
}

function TelemetryTile({ label, value, hint, hintTone }: { label: string; value: string; hint?: string; hintTone?: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <p className="text-xs uppercase tracking-wider text-mist-500">{label}</p>
      <p className="mt-0.5 font-mono text-sm text-mist-100">{value}</p>
      {hint ? <p className={clsx('mt-0.5 text-xs', hintTone ?? 'text-mist-500')}>{hint}</p> : null}
    </div>
  )
}


