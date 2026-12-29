import { clsx } from 'clsx'
import {
  CirclePause,
  CirclePlay,
  Clock3,
  Factory,
  Gauge,
  Radio,
  Square,
  Timer,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSendCommand, useSession, useSessions } from '../api/queries'
import { OeeFactorBar, OeeGauge } from '../components/OeeGauge'
import { useToast } from '../components/toast-context'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  PageHeader,
  ProgressBar,
  StatRow,
  StatusPill,
} from '../components/ui'
import { formatDateTime, formatDuration, formatNumber, relativeTime } from '../lib/format'

export function SimulationsPage() {
  const sessionsQuery = useSessions()
  const [selectedId, setSelectedId] = useState('')
  const sessions = sessionsQuery.data ?? []
  const activeId = selectedId || sessions[0]?.id || ''
  const sessionQuery = useSession(activeId)
  const sendCommand = useSendCommand(sessionQuery.data?.session.id ?? '')
  const toast = useToast()

  if (sessionsQuery.isLoading) {
    return <LoadingState label="Loading simulation history…" />
  }

  if (sessionsQuery.isError) {
    return (
      <ErrorState
        message={sessionsQuery.error instanceof Error ? sessionsQuery.error.message : undefined}
        onRetry={() => void sessionsQuery.refetch()}
      />
    )
  }

  if (sessions.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Production"
          title="Simulations"
          description="Every batch you launch is recorded with its events, stops and OEE metrics."
        />
        <EmptyState
          title="No simulations yet"
          description="Open a machine, configure a batch and launch it. You will be able to analyse the result here."
          icon={<Factory className="size-5" />}
          action={
            <Link to="/machines" className="btn-primary">
              Go to the machines
            </Link>
          }
        />
      </div>
    )
  }

  const detail = sessionQuery.data
  const session = detail?.session
  const oee = detail?.oee
  const completed = sessions.filter((item) => !item.isActive)
  const averageProgress =
    completed.length > 0
      ? completed.reduce((sum, item) => sum + item.progressPercent, 0) / completed.length
      : 0

  function handleCommand(command: 'pause' | 'resume' | 'stop') {
    if (!session) return
    if (command === 'stop' && !window.confirm('Stop this session?')) return
    sendCommand.mutate(command, {
      onSuccess: (result) => toast.push(result.message, { tone: 'info' }),
      onError: (error) =>
        toast.push('Could not apply the command', {
          tone: 'error',
          description: error instanceof Error ? error.message : undefined,
        }),
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Production"
        title="Simulations"
        description="History of the production orders run in the virtual plant, with their OEE and stop traceability."
        actions={
          <Link to="/machines" className="btn-secondary">
            <Factory className="size-4" />
            New simulation
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total sessions" value={formatNumber(sessions.length)} icon={<Timer className="size-4" />} />
        <MetricCard
          label="Completed"
          value={formatNumber(completed.length)}
          icon={<Gauge className="size-4" />}
          tone="emerald"
        />
        <MetricCard
          label="Active"
          value={formatNumber(sessions.length - completed.length)}
          icon={<Radio className="size-4" />}
          tone="violet"
        />
        <MetricCard
          label="Average progress"
          value={`${averageProgress.toFixed(0)}%`}
          icon={<Clock3 className="size-4" />}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <section className="panel h-fit overflow-hidden">
          <div className="border-b border-white/[0.05] px-5 py-4">
            <p className="eyebrow">Orders</p>
            <h2 className="mt-1 text-sm font-semibold text-mist-100">Select a session</h2>
          </div>
          <ul className="max-h-[560px] divide-y divide-white/[0.05] overflow-y-auto">
            {sessions.map((item) => {
              const selected = item.id === activeId
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={clsx(
                      'w-full px-5 py-3.5 text-left transition',
                      selected ? 'bg-glow/[0.07]' : 'hover:bg-white/[0.03]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={clsx('text-sm font-medium', selected ? 'text-glow-soft' : 'text-mist-100')}>
                        {item.machineName}
                      </span>
                      <StatusPill status={item.status} />
                    </div>
                    <p className="mt-1 font-mono text-xs uppercase tracking-widest text-mist-500">
                      {item.machineCode} · {item.faultProfile}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <ProgressBar value={item.progressPercent} tone={item.isActive ? 'glow' : 'emerald'} className="flex-1" />
                      <span className="font-mono text-xs text-mist-500">
                        {formatNumber(item.totalCount)}/{formatNumber(item.targetCount)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-mist-500">{relativeTime(item.startedAt)}</p>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        {sessionQuery.isLoading ? (
          <LoadingState label="Opening the session…" />
        ) : sessionQuery.isError || !session || !oee ? (
          <ErrorState
            title="Could not open the session"
            message={sessionQuery.error instanceof Error ? sessionQuery.error.message : undefined}
            onRetry={() => void sessionQuery.refetch()}
          />
        ) : (
          <div className="space-y-5">
            <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
                <div>
                  <p className="eyebrow">Session</p>
                  <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-mist-50">
                    {session.machineName}
                    <StatusPill status={session.status} />
                  </h2>
                  <p className="mt-0.5 font-mono text-xs uppercase tracking-widest text-mist-500">
                    {session.machineCode} · {formatDateTime(session.startedAt)}
                  </p>
                </div>
                {session.isActive ? (
                  <div className="flex flex-wrap gap-2">
                    {session.status === 'Paused' ? (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleCommand('resume')}
                        disabled={sendCommand.isPending}
                      >
                        <CirclePlay className="size-4" />
                        Resume
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleCommand('pause')}
                        disabled={sendCommand.isPending}
                      >
                        <CirclePause className="size-4" />
                        Pause
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => handleCommand('stop')}
                      disabled={sendCommand.isPending}
                    >
                      <Square className="size-4" />
                      Stop
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
                <div className="flex justify-center">
                  <OeeGauge value={oee.oeePct} size={168} label="OEE" sublabel={session.machineCode} />
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <StatRow label="Target" value={`${formatNumber(session.targetCount)} parts`} />
                    <StatRow label="Produced" value={formatNumber(session.totalCount)} />
                    <StatRow label="Good" value={formatNumber(session.goodCount)} accent="text-emerald-300" />
                    <StatRow label="Scrap" value={formatNumber(session.scrapCount)} accent="text-rose-300" />
                    <StatRow label="Planned downtime" value={formatDuration(session.plannedDowntimeSeconds)} />
                    <StatRow
                      label="Unplanned downtime"
                      value={formatDuration(session.unplannedDowntimeSeconds)}
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-mist-500">Progress</span>
                      <span className="font-mono text-mist-100">
                        {formatNumber(session.totalCount)} / {formatNumber(session.targetCount)}
                      </span>
                    </div>
                    <ProgressBar value={session.progressPercent} showLabel />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-mist-500">
                    <span className="chip border-white/10 bg-white/[0.03]">Profile: {session.faultProfile}</span>
                    <span className="chip border-white/10 bg-white/[0.03]">
                      {session.endedAt ? `Ended: ${formatDateTime(session.endedAt)}` : 'In progress'}
                    </span>
                    {session.completionReason ? (
                      <span className="chip border-white/10 bg-white/[0.03]">{session.completionReason}</span>
                    ) : null}
                    <Link to={`/machines/${session.machineId}`} className="ml-auto font-semibold text-glow-soft hover:underline">
                      Open machine
                    </Link>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-white/[0.05] p-5 sm:grid-cols-3">
                <OeeFactorBar label="Availability" value={oee.availabilityPct} />
                <OeeFactorBar label="Performance" value={oee.performancePct} />
                <OeeFactorBar label="Quality" value={oee.qualityPct} />
              </div>
            </section>

            <section className="panel p-5">
              <p className="eyebrow">Calculation</p>
              <h2 className="mt-1 text-sm font-semibold text-mist-100">OEE inputs</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 grid-cols-1">
                <StatRow label="Planned production time" value={formatDuration(oee.plannedProductionSeconds)} />
                <StatRow label="Operating time" value={formatDuration(oee.operatingSeconds)} />
                <StatRow label="Ideal cycle" value={`${formatNumber(oee.idealCycleTimeSeconds, 1)} s`} />
                <StatRow label="Total downtime" value={formatDuration(oee.plannedDowntimeSeconds + oee.unplannedDowntimeSeconds)} />
              </div>
              <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-mist-500">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-300" />
                OEE = Availability × Performance × Quality. Stops and scrap lower the indicator even while the machine
                keeps producing.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

