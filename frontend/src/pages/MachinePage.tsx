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
  { label: 'Primer lote', faultProfile: 'none', faultText: 'sin fallos', plannedMinutes: 4 },
  { label: 'Entrenar averías', faultProfile: 'breakdown', faultText: 'herramienta gastada', plannedMinutes: 6 },
  { label: 'Control de calidad', faultProfile: 'quality-drift', faultText: 'deriva de calidad', plannedMinutes: 10 },
  { label: 'Mantenimiento', faultProfile: 'planned-maintenance', faultText: 'parada planificada', plannedMinutes: 5 },
]

const piecesThatFit = (minutes: number, cycleSeconds: number) =>
  Math.max(4, Math.floor((minutes * 60) / Math.max(1, cycleSeconds)))

// Stops and tool changes also take time, so presets leave ~10 % headroom to finish within the window.
const presetPieces = (minutes: number, cycleSeconds: number) => Math.max(4, Math.floor(piecesThatFit(minutes, cycleSeconds) * 0.9))

type MachineRole = 'operator' | 'supervisor' | 'engineer'

const machineRoles: RoleOption<MachineRole>[] = [
  {
    id: 'operator',
    label: 'Operario',
    icon: HardHat,
    description: 'Pantalla a pie de máquina: lanzar el lote, controlarlo y registrar por qué se detiene.',
  },
  {
    id: 'supervisor',
    label: 'Supervisor',
    icon: LineChart,
    description: 'Panel de planta: OEE, pérdidas por motivo y tendencia para decidir qué mejorar.',
  },
  {
    id: 'engineer',
    label: 'Ingeniero',
    icon: Code2,
    description: 'Vista técnica: telemetría, eventos, integración MQTT y mantenimiento de la máquina.',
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
  Warning: 'Aviso',
  Critical: 'Crítica',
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
  // data, other people's runs) shows up as "Sin clasificar" for the supervisor instead of blocking work.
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
    return <LoadingState label="Sincronizando la máquina…" />
  }

  if (machineQuery.isError || !machine) {
    return (
      <ErrorState
        title="Máquina no disponible"
        message={machineQuery.error instanceof Error ? machineQuery.error.message : undefined}
        onRetry={() => void machineQuery.refetch()}
      />
    )
  }

  function handleStart(event: FormEvent) {
    event.preventDefault()
    if (pendingStops.length > 0) {
      toast.push('Clasifica primero las paradas pendientes', { tone: 'error' })
      return
    }
    startSession.mutate(
      { targetCount, plannedMinutes, faultProfile, cuttingSpeedPct, feedPct, simulationSpeed },
      {
        onSuccess: (value) => {
          rememberBatch(value.id)
          toast.push('Sesión iniciada', {
            tone: 'success',
            description: `${value.machineName} producirá ${formatNumber(targetCount)} piezas a Vc ${cuttingSpeedPct} % y f ${feedPct} % · ${
              faultProfiles.find((profile) => profile.value === faultProfile)?.label ?? faultProfile
            }.`,
          })
        },
        onError: (error) =>
          toast.push('No se pudo iniciar la sesión', {
            tone: 'error',
            description: error instanceof Error ? error.message : undefined,
          }),
      },
    )
  }

  function handleCommand(command: 'pause' | 'resume' | 'stop' | 'tool-change') {
    if (command === 'stop' && !window.confirm('¿Detener la sesión actual? Se cerrará la orden de producción.')) {
      return
    }

    sendCommand.mutate(command, {
      onSuccess: (result) => toast.push(result.message, { tone: 'info' }),
      onError: (error) =>
        toast.push('No se pudo aplicar el comando', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  function handleReset() {
    if (!window.confirm('Reiniciar la máquina detendrá la sesión activa y limpiará las alarmas. ¿Continuar?')) {
      return
    }

    resetMachine.mutate(undefined, {
      onSuccess: (result) =>
        toast.push('Máquina reiniciada', { tone: 'success', description: result.status }),
      onError: (error) =>
        toast.push('No se pudo reiniciar la máquina', {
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
          toast.push('No se pudo guardar el motivo', {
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
        <p className="eyebrow">Nueva producción</p>
        <h2 className="mt-1 text-lg font-semibold text-mist-50">Lanzar una sesión de simulación</h2>
        <p className="mt-1 text-xs text-mist-500">
          La máquina está en espera. Configura el lote y elige un perfil de fallo para entrenar la respuesta a
          incidencias.
        </p>
      </div>

      <form className="space-y-6 p-5" onSubmit={handleStart}>
        <div>
          <p className="mb-2 text-xs font-semibold text-mist-300">Configuraciones rápidas</p>
          <div className="flex flex-wrap gap-2">
            {quickConfigs.map((preset) => {
              const config = {
                ...preset,
                targetCount: presetPieces(
                  preset.plannedMinutes,
                  realCycleSeconds(machine.idealCycleTimeSeconds, NOMINAL_PCT, NOMINAL_PCT),
                ),
              }
              const description = `${config.targetCount} piezas · ${config.plannedMinutes} min · ${config.faultText}`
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
          <p className="text-xs font-semibold text-mist-300">Parámetros de corte (% del valor nominal del catálogo)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <PctPicker label="Velocidad de corte (Vc)" value={cuttingSpeedPct} onChange={setCuttingSpeedPct} />
            <PctPicker label="Avance (f)" value={feedPct} onChange={setFeedPct} />
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <PlanStat label="Ciclo real" value={formatSeconds(plannedCycle)} />
            <PlanStat label="Rendimiento máx." value={`${(performanceAt(cuttingSpeedPct, feedPct) * 100).toFixed(0)} %`} />
            <PlanStat
              label="Desgaste por pieza"
              value={`×${relativeWear(cuttingSpeedPct, feedPct).toFixed(2)}`}
              tone={relativeWear(cuttingSpeedPct, feedPct) > 1.6 ? 'text-amber-300' : undefined}
            />
            <PlanStat
              label={`Ra esperada (máx. ${RA_LIMIT.toLocaleString('en-US')})`}
              value={`${roughness.toLocaleString('en-US', { maximumFractionDigits: 1 })} µm`}
              tone={roughness > RA_LIMIT * 0.95 ? 'text-rose-300' : undefined}
            />
          </dl>
          <p className="text-xs leading-5 text-mist-500">
            El ciclo ideal del OEE corresponde a Vc y f al 130 %. La velocidad desgasta mucho la herramienta (∝ Vc³); el
            avance, poco (∝ f), pero empeora el acabado (Ra ∝ f²): al 130 % se supera el Ra del plano y aparecen rechazos.
          </p>
          <button type="button" className="text-xs font-semibold text-glow-soft hover:underline" onClick={() => setShowProgram((v) => !v)}>
            {showProgram ? 'Ocultar el programa de la pieza' : 'Ver el programa de la pieza con estos parámetros'}
          </button>
          {showProgram ? (
            <GcodeViewer
              key={program.program}
              initialProgram={program.program}
              readOnly
              hideTime
              caption={`Programa de la pieza · ${program.summary}`}
            />
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-mist-300">Velocidad de simulación</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Velocidad de simulación">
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
            Acelera el reloj de la planta. El OEE se mide en tiempo simulado, así que el resultado es el mismo; a ×10 tendrás
            menos margen para reaccionar a la vibración.
          </p>
        </div>

        {showAdvanced ? (
      <>
        <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="target-count" className="mb-2 block text-xs font-semibold text-mist-300">
                  Piezas objetivo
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
                  Duración planificada del lote
                </label>
                <select
                  id="planned-minutes"
                  className="field"
                  value={plannedMinutes}
                  onChange={(event) => setPlannedMinutes(Number(event.target.value))}
                >
                  {[2, 5, 10, 15, 30].map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutos
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-mist-500">
                  Con un ciclo real de {formatSeconds(plannedCycle)} caben unas{' '}
                  <span className="font-mono text-mist-300">{fits}</span> piezas sin paradas.
                  {targetCount > fits
                    ? ' No cabe el lote: al agotarse la ventana la orden se cerrará incompleta. Amplía la duración o sube la velocidad.'
                    : targetCount > fits * 0.9
                      ? ' Margen justo: una parada o un cambio de herramienta pueden dejar el lote sin terminar.'
                      : ' Hay margen para paradas. Si la orden acaba antes, la máquina queda libre: el OEE se mide sobre el tiempo que ocupa la orden.'}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-mist-300">Perfil de fallo</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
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
        Configuración avanzada (piezas, duración y perfil de fallo)
      </button>
    )}

    {startSession.isError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/[0.06] px-3.5 py-2.5 text-xs text-rose-200">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            {startSession.error instanceof Error
              ? startSession.error.message
              : 'No se pudo iniciar la sesión.'}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
          <p className="max-w-md text-xs text-mist-500">
            Se lanzará:{' '}
            <span className="font-mono text-mist-300">
              {targetCount} piezas · {plannedMinutes} min · Vc {cuttingSpeedPct} % · f {feedPct} % · ×{simulationSpeed}
            </span>{' '}
            ·{' '}
            {faultProfiles.find((profile) => profile.value === faultProfile)?.label}
            {targetCount > fits ? (
              <span className="mt-1 block text-amber-200">
                No caben {targetCount} piezas en {plannedMinutes} min (unas {fits} sin paradas): la orden se cerrará incompleta.
              </span>
            ) : null}
            {pendingStops.length > 0 ? (
              <span className="mt-1 block text-amber-200">
                Antes de un nuevo lote, clasifica las {pendingStops.length} paradas pendientes del lote anterior.
              </span>
            ) : null}
          </p>
          <button type="submit" className="btn-primary" disabled={startSession.isPending || pendingStops.length > 0}>
            <Play className="size-4" />
            {startSession.isPending ? 'Arrancando…' : 'Iniciar producción'}
          </button>
        </div>
      </form>
    </section>
  )

  const historyPanel = (
  <section className="panel overflow-hidden">
    <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
      <div>
        <p className="eyebrow">Tendencia</p>
        <h2 className="mt-1 text-lg font-semibold text-mist-50">Histórico de OEE</h2>
      </div>
      <span className="chip border-white/10 bg-white/[0.03] text-mist-500">
        <Gauge className="size-3.5" />
        {history.length} snapshots
      </span>
    </div>
    <div className="p-4">
      {historyQuery.isLoading ? (
        <p className="py-10 text-center text-sm text-mist-500">Cargando histórico…</p>
      ) : history.length === 0 ? (
        <EmptyState
          title="Sin histórico todavía"
          description="Cuando termine una sesión se guardará un snapshot de OEE para analizar la tendencia."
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
        <p className="eyebrow">Trazabilidad</p>
        <h2 className="mt-1 text-lg font-semibold text-mist-50">Flujo de eventos</h2>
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
      <h2 className="text-sm font-semibold text-mist-100">Ficha técnica</h2>
    </div>
    <div className="mt-3">
      <StatRow label="Código" value={machine.code} />
      <StatRow label="Tipo" value={machineTypeLabels[machine.type] ?? machine.type} />
      <StatRow label="Controlador" value={machine.controller} />
      <StatRow label="Ejes" value={machine.axisCount} />
      <StatRow label="Ciclo ideal (Vc y f al 130 %)" value={formatSeconds(machine.idealCycleTimeSeconds)} />
      <StatRow label="Ciclo a valores nominales" value={formatSeconds(realCycleSeconds(machine.idealCycleTimeSeconds, NOMINAL_PCT, NOMINAL_PCT))} />
      <StatRow label="Ubicación" value={machine.location} />
    </div>
    <p className="mt-3 border-t border-white/[0.05] pt-3 text-xs leading-5 text-mist-500">{machine.description}</p>
  </section>
  )

  const telemetryPanel = (
  <section className="panel p-5">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Activity className="size-4 text-glow-soft" />
        <h2 className="text-sm font-semibold text-mist-100">Telemetría</h2>
      </div>
      <span
        className={clsx(
          'size-1.5 rounded-full',
          realtime.connected ? 'bg-emerald-400 motion-safe:animate-pulse' : 'bg-mist-700',
        )}
      />
    </div>

    <div className="mt-3 grid grid-cols-2 gap-2">
      <TelemetryTile label="Husillo" value={latest?.spindleRpm != null ? `${formatNumber(latest.spindleRpm)} rpm` : '—'} />
      <TelemetryTile label="Carga" value={latest?.loadPct != null ? `${latest.loadPct.toFixed(0)}%` : '—'} />
      <TelemetryTile
        label="Temperatura"
        value={latest?.temperatureC != null ? `${latest.temperatureC.toFixed(1)} °C` : '—'}
      />
      <TelemetryTile
        label="Vibración"
        value={latest?.vibrationMmS != null ? `${latest.vibrationMmS.toFixed(2)} mm/s` : '—'}
        hint={zone?.label}
        hintTone={zone?.tone}
      />
      <TelemetryTile
        label="Piezas desde cambio"
        value={latest?.partsSinceToolChange != null ? formatNumber(latest.partsSinceToolChange) : '—'}
      />
      <TelemetryTile label="Cambios de herramienta" value={session ? formatNumber(session.toolChanges) : '—'} />
    </div>

    <div className="mt-3">
      {samples.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-mist-500">
          Esperando muestras de telemetría del simulador…
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-xs text-mist-500">Vibración del husillo (mm/s RMS) y zonas ISO 10816-1</p>
            <VibrationChart samples={samples} />
          </div>
          <div>
            <p className="mb-1 text-xs text-mist-500">Carga (%) y temperatura (°C)</p>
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
        <h2 className="text-sm font-semibold text-mist-100">Alarmas</h2>
      </div>
      <span className="font-mono text-xs text-mist-500">{alarms.length}</span>
    </div>

    {alarmsQuery.isLoading ? (
      <p className="px-5 py-8 text-center text-sm text-mist-500">Cargando alarmas…</p>
    ) : alarms.length === 0 ? (
      <p className="px-5 py-8 text-center text-xs text-mist-500">Sin alarmas registradas.</p>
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
              {alarm.clearedAt ? ` → ${formatDateTime(alarm.clearedAt)}` : ' · activa'}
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
          <p className="eyebrow">Paso 2 · Produce</p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-mist-50">
            Orden en curso
            <StatusPill status={session.status} label={statusLabels[session.status] ?? session.status} />
          </h2>
          <p className="mt-1 text-xs text-mist-500">
            {session.plannedMinutes} min planificados · Vc {session.cuttingSpeedPct} % · f {session.feedPct} % · ×
            {session.simulationSpeed} ·{' '}
            {profileMeta?.label ?? session.faultProfile}
          </p>
        </div>
      </div>
      <div className="space-y-5 p-5">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Producidas</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-mist-50">
              {formatNumber(session.totalCount)}
              <span className="text-base text-mist-500">/{formatNumber(session.targetCount)}</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Buenas</p>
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
              <p className="text-xs font-semibold text-mist-100">Estado de la herramienta</p>
              <p className="mt-0.5 text-xs text-mist-500">
                Lo que ve el operario en el panel: vibración, carga y contador de vida.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => handleCommand('tool-change')}
              disabled={sendCommand.isPending || session.status !== 'Running' || !cutting}
              title={cutting ? 'Parada de unos 8 s para cambiar la herramienta' : 'Disponible con la máquina cortando'}
            >
              <Wrench className="size-4" /> Cambiar herramienta
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <TelemetryTile
              label="Vibración"
              value={latest?.vibrationMmS != null ? `${latest.vibrationMmS.toFixed(2)} mm/s` : '—'}
              hint={zone?.label}
              hintTone={zone?.tone}
            />
            <TelemetryTile label="Carga" value={latest?.loadPct != null ? `${latest.loadPct.toFixed(0)} %` : '—'} />
            <TelemetryTile
              label="Piezas con esta herramienta"
              value={latest?.partsSinceToolChange != null ? formatNumber(latest.partsSinceToolChange) : '—'}
            />
            <TelemetryTile label="Cambios" value={formatNumber(session.toolChanges)} />
          </div>
          {samples.length > 1 ? (
            <div className="mt-3">
              <VibrationChart samples={samples} compact />
            </div>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {session.status === 'Paused' ? (
            <button
              type="button"
              className="btn-primary justify-center py-3 text-base"
              onClick={() => handleCommand('resume')}
              disabled={sendCommand.isPending}
            >
              <CirclePlay className="size-5" /> Reanudar
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary justify-center py-3 text-base"
              onClick={() => handleCommand('pause')}
              disabled={sendCommand.isPending}
            >
              <CirclePause className="size-5" /> Pausar
            </button>
          )}
          <button
            type="button"
            className="btn-danger justify-center py-3 text-base"
            onClick={() => handleCommand('stop')}
            disabled={sendCommand.isPending}
          >
            <Square className="size-5" /> Detener orden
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
          <p className="eyebrow">{session ? 'Lote en curso' : 'Último lote'}</p>
          <h2 className="mt-1 text-lg font-semibold text-mist-50">Eficiencia (OEE)</h2>
        </div>
        {session ? (
          <span className="text-xs text-mist-500">
            {formatNumber(session.totalCount)} / {formatNumber(session.targetCount)} piezas
          </span>
        ) : null}
      </div>
      {oee ? (
        <div className="grid gap-6 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
          <OeeGauge value={oee.oeePct} size={150} label="OEE" sublabel={machine.code} />
          <div className="space-y-4">
            <OeeFactorBar
              label="Disponibilidad"
              value={oee.availabilityPct}
              hint={`${formatDuration(oee.unplannedDowntimeSeconds)} de parada no planificada`}
            />
            <OeeFactorBar
              label="Rendimiento"
              value={oee.performancePct}
              hint={`${formatDuration(oee.operatingSeconds)} operando · ciclo ideal ${formatSeconds(oee.idealCycleTimeSeconds)}`}
            />
            <OeeFactorBar
              label="Calidad"
              value={oee.qualityPct}
              hint={`${formatNumber(oee.goodCount)} buenas de ${formatNumber(oee.totalCount)}`}
            />
          </div>
        </div>
      ) : (
        <p className="p-5 text-sm text-mist-500">Todavía no hay lotes en esta máquina.</p>
      )}
      {pendingStops.length > 0 ? (
        <p className="flex items-center gap-2 border-t border-white/[0.05] px-5 py-3 text-xs text-amber-200">
          <ClipboardList className="size-3.5" />
          Hay {pendingStops.length} paradas sin motivo: el operario debe clasificarlas para que el análisis sea fiable.
        </p>
      ) : null}
    </section>
  )

  // Engineer: how this machine is wired into the platform, plus maintenance actions.
  const integrationPanel = (
    <section className="panel p-5">
      <div className="flex items-center gap-2">
        <Radio className="size-4 text-glow-soft" />
        <h2 className="text-sm font-semibold text-mist-100">Integración</h2>
      </div>
      <p className="mt-3 text-xs text-mist-500">Tópicos MQTT de esta máquina</p>
      <code className="mt-1 block rounded-lg border border-white/10 bg-ink-950 px-3 py-2 font-mono text-xs text-glow-soft">
        cnc/{machine.code}/events
      </code>
      <code className="mt-1 block rounded-lg border border-white/10 bg-ink-950 px-3 py-2 font-mono text-xs text-amber-200">
        cnc/{machine.code}/commands
      </code>
      <Link to="/lab" className="btn-secondary mt-3 w-full justify-center">
        Ver el pipeline en el laboratorio <ArrowRight className="size-4" />
      </Link>
      <div className="mt-4 border-t border-white/[0.05] pt-4">
        <p className="text-xs text-mist-500">Mantenimiento: detiene la sesión activa y limpia las alarmas.</p>
        <button type="button" className="btn-secondary mt-2 w-full justify-center" onClick={handleReset} disabled={resetMachine.isPending}>
          <RotateCcw className="size-4" />
          {resetMachine.isPending ? 'Reiniciando…' : 'Reiniciar máquina'}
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
          Todas las máquinas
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
            {realtime.connected ? 'SignalR en vivo' : 'Sin conexión en vivo'}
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
                  Ciclo ideal {formatSeconds(machine.idealCycleTimeSeconds)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="eyebrow">Último evento</p>
              <p className="mt-1 font-mono text-xs text-mist-300">{relativeTime(machine.lastEventAt)}</p>
            </div>
            {alarms.length > 0 ? (
              <span className="chip border-rose-400/25 bg-rose-400/10 text-rose-300">
                <TriangleAlert className="size-3.5" />
                {alarms.filter((alarm) => alarm.active).length} activas
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <div data-tour="role-tabs">
        <RoleTabs roles={machineRoles} value={role} onChange={setRole} />
      </div>

      {role === 'operator' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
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
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <div data-tour="oee-panel">{oeePanel}</div>
            <section data-tour="loss-pareto" className="panel p-5">
              <p className="eyebrow">Pérdidas de disponibilidad</p>
              <h2 className="mb-4 mt-1 text-lg font-semibold text-mist-50">Tiempo parado por motivo</h2>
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
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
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
                  caption={`Programa en ejecución · ${partProgram(machine.type, session.cuttingSpeedPct, session.feedPct).summary}`}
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


