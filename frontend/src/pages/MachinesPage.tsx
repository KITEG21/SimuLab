import { Activity, Factory, Gauge, Radio, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useMachines, useSessions } from '../api/queries'
import { MachineCard } from '../components/MachineCard'
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatusPill } from '../components/ui'
import { formatNumber, formatPercent, relativeTime } from '../lib/format'

export function MachinesPage() {
  const machinesQuery = useMachines()
  const sessionsQuery = useSessions()

  if (machinesQuery.isLoading) {
    return <LoadingState label="Connecting to the plant…" />
  }

  if (machinesQuery.isError || !machinesQuery.data) {
    return (
      <ErrorState
        message={machinesQuery.error instanceof Error ? machinesQuery.error.message : undefined}
        onRetry={() => void machinesQuery.refetch()}
      />
    )
  }

  const machines = machinesQuery.data
  const running = machines.filter((machine) => machine.state === 'Running').length
  const activeAlarms = machines.reduce((sum, machine) => sum + machine.activeAlarms, 0)
  const oeeValues = machines.map((machine) => machine.liveOee?.oeePct).filter((value): value is number => value != null)
  const averageOee = oeeValues.length > 0 ? oeeValues.reduce((sum, value) => sum + value, 0) / oeeValues.length : 0
  const sessions = sessionsQuery.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Virtual plant"
        title="CNC machines"
        description="Three machining centres connected to the industrial simulator. Launch batches, control the session and watch OEE in real time."
        actions={
          <span className="chip border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200">
            <Radio className="size-3.5" />
            {running} running
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Active machines"
          value={`${running}/${machines.length}`}
          hint="Current operating state"
          icon={<Factory className="size-4" />}
          tone="emerald"
        />
        <MetricCard
          label="Average live OEE"
          value={formatPercent(averageOee, 1)}
          hint="Only machines in production"
          icon={<Gauge className="size-4" />}
          tone="glow"
        />
        <MetricCard
          label="Active alarms"
          value={formatNumber(activeAlarms)}
          hint="Need attention"
          icon={<TriangleAlert className="size-4" />}
          tone={activeAlarms > 0 ? 'rose' : 'emerald'}
        />
        <MetricCard
          label="Sessions"
          value={formatNumber(sessions.length)}
          hint="Operator history"
          icon={<Activity className="size-4" />}
          tone="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {machines.map((machine) => (
          <MachineCard key={machine.id} machine={machine} />
        ))}
      </div>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
          <div>
            <p className="eyebrow">History</p>
            <h2 className="mt-1 text-lg font-semibold text-mist-50">Recent sessions</h2>
          </div>
          <Link to="/progress" className="text-xs font-semibold text-glow-soft hover:underline">
            See progress
          </Link>
        </div>

        {sessionsQuery.isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-mist-500">Loading sessions…</p>
        ) : sessions.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No sessions yet"
              description="Pick a machine and launch your first virtual batch."
              icon={<Factory className="size-5" />}
              action={
                <Link to={`/machines/${machines[0]?.id ?? ''}`} className="btn-primary">
                  Start production
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-xs uppercase tracking-[0.16em] text-mist-500">
                  <th className="px-5 py-3 font-medium">Machine</th>
                  <th className="px-5 py-3 font-medium">State</th>
                  <th className="px-5 py-3 font-medium">Production</th>
                  <th className="px-5 py-3 font-medium">Profile</th>
                  <th className="px-5 py-3 font-medium">Started</th>
                  <th className="px-5 py-3 text-right font-medium">Progress</th>
                </tr>
              </thead>
              <tbody>
                {sessions.slice(0, 10).map((session) => (
                  <tr key={session.id} className="table-row">
                    <td className="px-5 py-3">
                      <Link to={`/machines/${session.machineId}`} className="font-medium text-mist-100 hover:text-glow-soft">
                        {session.machineName}
                      </Link>
                      <p className="font-mono text-xs uppercase tracking-widest text-mist-500">{session.machineCode}</p>
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={session.status} />
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-mist-300">
                      {formatNumber(session.totalCount)} / {formatNumber(session.targetCount)}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-mist-500">{session.faultProfile}</td>
                    <td className="px-5 py-3 text-xs text-mist-500">{relativeTime(session.startedAt)}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-mist-300">
                      {session.progressPercent.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
