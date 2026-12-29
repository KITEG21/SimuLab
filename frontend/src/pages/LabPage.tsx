import { clsx } from 'clsx'
import {
  Activity,
  ArrowRight,
  CircleHelp,
  Copy,
  Cpu,
  Database,
  Network,
  Radio,
  Server,
  Terminal,
  TriangleAlert,
  Workflow,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLab } from '../api/queries'
import { EventFeed, type FeedEvent } from '../components/EventFeed'
import { LabLiveTest } from '../components/LabLiveTest'
import { GuidedTour } from '../tutorial/GuidedTour'
import { iiotLabTour } from '../tutorial/tours'
import { useTour } from '../tutorial/useTour'
import { useToast } from '../components/toast-context'
import { EmptyState, ErrorState, LoadingState, MetricCard, PageHeader, StatRow, StatusPill } from '../components/ui'
import { formatDuration, formatNumber, relativeTime } from '../lib/format'

export function LabPage() {
  const labQuery = useLab()
  const tour = useTour(iiotLabTour.id)
  const toast = useToast()

  if (labQuery.isLoading) {
    return <LoadingState label="Inspecting the IIoT lab…" />
  }

  if (labQuery.isError || !labQuery.data) {
    return (
      <ErrorState
        message={labQuery.error instanceof Error ? labQuery.error.message : undefined}
        onRetry={() => void labQuery.refetch()}
      />
    )
  }

  const { machines, recentEvents, metrics, broker } = labQuery.data
  const machineCodes = new Map(machines.map((machine) => [machine.id, machine.code]))
  const events: FeedEvent[] = recentEvents.map((event) => ({
    eventId: event.eventId,
    machineCode: machineCodes.get(event.machineId),
    type: event.type,
    occurredAt: event.occurredAt,
    data: event.data,
  }))

  // The broker rejects anonymous clients; "lab" is a read-only account that can watch but not inject events.
  const subscribeCommand = `mosquitto_sub -h localhost -u lab -P lab -t '${broker.eventsTopicPattern}' -v`
  // In embedded mode the simulator runs inside the API: there is no broker to listen to.
  const embedded = !broker.transport.startsWith('MQTT')

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.push('Copied to the clipboard', { tone: 'success', description: label })
    } catch {
      toast.push('Could not copy', { tone: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      {tour.active ? <GuidedTour tour={iiotLabTour} onClose={tour.close} /> : null}
      <PageHeader
        eyebrow="Industry 4.0"
        title="IIoT lab"
        description="This is how a connected plant communicates: machines publish events on an MQTT broker and the platform processes them in real time. Run a test and follow them step by step."
        actions={
          <>
          <button type="button" className="btn-secondary" onClick={tour.start}>
            <CircleHelp className="size-4" /> Tutorial
          </button>
          <span
            className={clsx(
              'chip',
              broker.simulatorAvailable
                ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                : 'border-amber-400/25 bg-amber-400/10 text-amber-300',
            )}
          >
            <Radio className="size-3.5" />
            {!broker.simulatorAvailable
              ? 'Simulator not available'
              : embedded
                ? 'Embedded simulator · no broker'
                : 'Simulator connected over MQTT'}
          </span>
          </>
        }
      />

      <LabLiveTest eventsTopicPattern={broker.eventsTopicPattern} embedded={embedded} />

      <div data-tour="lab-metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Completed sessions"
          value={formatNumber(metrics.sessionsCompleted)}
          icon={<Activity className="size-4" />}
          tone="glow"
        />
        <MetricCard
          label="Event types"
          value={formatNumber(metrics.distinctEventTypes)}
          hint="Integration contract"
          icon={<Workflow className="size-4" />}
          tone="violet"
        />
        <MetricCard
          label="Recorded alarms"
          value={formatNumber(metrics.alarmCount)}
          icon={<TriangleAlert className="size-4" />}
          tone={metrics.alarmCount > 0 ? 'amber' : 'emerald'}
        />
        <MetricCard
          label="Unplanned downtime"
          value={formatDuration(metrics.unplannedDowntimeSeconds)}
          icon={<Server className="size-4" />}
          tone="rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section data-tour="lab-broker" className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Broker</p>
                <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-mist-50">
                  <Network className="size-4 text-glow-soft" />
                  MQTT messaging layer
                </h2>
              </div>
              <span className="chip border-white/10 bg-white/[0.03] text-mist-500">{broker.transport}</span>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mist-500">
                    Events (device → API)
                  </p>
                  <CopyButton value={broker.eventsTopicPattern} onCopy={copy} />
                </div>
                <code className="mt-2 block overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 px-3.5 py-3 font-mono text-xs text-glow-soft">
                  {broker.eventsTopicPattern}
                </code>
                <p className="mt-1.5 text-xs text-mist-500">
                  JSON envelope with eventId, machineCode, type and payload.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mist-500">
                    Commands (API → device)
                  </p>
                  <CopyButton value={broker.commandsTopicPattern} onCopy={copy} />
                </div>
                <code className="mt-2 block overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 px-3.5 py-3 font-mono text-xs text-amber-glow">
                  {broker.commandsTopicPattern}
                </code>
                <p className="mt-1.5 text-xs text-mist-500">
                  start, pause, resume, tool-change, stop and reset; start carries the batch configuration.
                </p>
              </div>
            </div>

            <div className="border-t border-white/[0.05] px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-xs font-semibold text-mist-300">
                  <Terminal className="size-3.5" />
                  Listen to the stream from your terminal
                </p>
                <CopyButton value={subscribeCommand} onCopy={copy} />
              </div>
              {embedded ? (
                <p className="mt-2 text-xs text-amber-200">
                  The API is running in embedded mode and there is no broker: this command will only receive events if you
                  start the platform with Docker Compose (MQTT mode).
                </p>
              ) : null}
              <pre className="mt-2 overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 px-3.5 py-3 font-mono text-xs text-mist-300">
                {subscribeCommand}
              </pre>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 grid-cols-1">
                <StatRow label="Topic prefix" value={broker.topicPrefix} />
                <StatRow label="Transport" value={broker.transport} />
              </div>
            </div>
          </section>

          <section data-tour="lab-pipeline-docs" className="panel overflow-hidden">
            <div className="border-b border-white/[0.05] px-5 py-4">
              <p className="eyebrow">Pipeline</p>
              <h2 className="mt-1 text-lg font-semibold text-mist-50">From sensor to screen</h2>
            </div>
            <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2">
              {[
                {
                  icon: <Cpu className="size-4" />,
                  title: '1. CNC simulator',
                  text: 'Generates cycles, telemetry, alarms and stops with configurable fault profiles.',
                },
                {
                  icon: <Radio className="size-4" />,
                  title: '2. MQTT broker',
                  text: 'Publishes on cnc/{machine}/events and receives commands on cnc/{machine}/commands.',
                },
                {
                  icon: <Database className="size-4" />,
                  title: '3. Idempotent ingestion',
                  text: 'The API validates the ingest key, deduplicates by eventId and updates the session state.',
                },
                {
                  icon: <Server className="size-4" />,
                  title: '4. PostgreSQL + SignalR',
                  text: 'Historical persistence and live broadcast of events, telemetry and OEE to the frontend.',
                },
              ].map((step) => (
                <div key={step.title} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex items-center gap-2 text-glow-soft">
                    {step.icon}
                    <p className="text-xs font-semibold text-mist-100">{step.title}</p>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-mist-500">{step.text}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Traffic</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Recent industrial events</h2>
              </div>
              <Link to="/machines" className="inline-flex items-center gap-1 text-xs font-semibold text-glow-soft hover:underline">
                See machines
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="max-h-[420px] overflow-y-auto px-5">
              {events.length === 0 ? (
                <EmptyState
                  title="No recent events"
                  description="Start a simulation to fill the event bus."
                  icon={<Radio className="size-5" />}
                />
              ) : (
                <EventFeed events={events} />
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section data-tour="lab-devices" className="panel overflow-hidden">
            <div className="border-b border-white/[0.05] px-5 py-4">
              <p className="eyebrow">Devices</p>
              <h2 className="mt-1 text-sm font-semibold text-mist-100">Plant nodes</h2>
            </div>
            <ul className="divide-y divide-white/[0.05]">
              {machines.map((machine) => (
                <li key={machine.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/machines/${machine.id}`} className="text-sm font-medium text-mist-100 hover:text-glow-soft">
                      {machine.name}
                    </Link>
                    <StatusPill status={machine.state} />
                  </div>
                  <p className="mt-0.5 font-mono text-xs uppercase tracking-widest text-mist-500">
                    {machine.code} · {machine.controller}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-mist-500">
                    <span>{machine.lastEventAt ? `Last event ${relativeTime(machine.lastEventAt)}` : 'No events'}</span>
                    {machine.activeAlarms > 0 ? (
                      <span className="text-rose-300">{machine.activeAlarms} alarmas</span>
                    ) : (
                      <span className="text-emerald-300">OK</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section data-tour="lab-contract" className="panel p-5">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-glow-soft" />
              <h2 className="text-sm font-semibold text-mist-100">Event contract</h2>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 p-3.5 font-mono text-xs leading-5 text-mist-300">
{`{
  "eventId": "uuid",
  "machineCode": "mill-01",
  "sessionId": "uuid",
  "type": "production.cycle",
  "occurredAt": "2026-…",
  "data": {
    "count": 1,
    "scrapCount": 0,
    "cycleSeconds": 6.2
  }
}`}
            </pre>
            <p className="mt-3 text-xs leading-5 text-mist-500">
              The available types are session.started, state.changed, production.cycle, alarm.raised, alarm.cleared,
              downtime.started, downtime.ended, telemetry, session.completed and fault.injected.
            </p>
          </section>

          <section data-tour="lab-ingest" className="panel p-5">
            <p className="eyebrow">Secure ingestion</p>
            <p className="mt-2 text-xs leading-5 text-mist-500">
              Over HTTP, <code className="font-mono text-glow-soft">/api/ingest/events</code> requires the{' '}
              <code className="font-mono text-glow-soft">X-Ingest-Key</code> header. Over MQTT, the broker rejects anonymous
              clients: each role has its own account and a per-topic ACL (only the simulator can publish events; the{' '}
              <code className="font-mono text-mist-300">lab</code> account can only read them). Repeated eventIds are
              ignored to keep ingestion idempotent.
            </p>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-mist-500">Active sessions</span>
              <span className="font-mono text-mist-100">
                {machines.filter((machine) => machine.activeSession).length}/{machines.length}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-mist-500">Average quality</span>
              <span className="font-mono text-mist-100">{metrics.qualityPct.toFixed(1)}%</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-mist-500">Best OEE</span>
              <span className="font-mono text-mist-100">{metrics.bestOeePct.toFixed(1)}%</span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function CopyButton({ value, onCopy }: { value: string; onCopy: (value: string, label: string) => void }) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-xs font-medium text-mist-500 transition hover:border-glow/30 hover:text-glow-soft"
      onClick={() => onCopy(value, value)}
      title="Copy"
    >
      <Copy className="size-3" />
      Copy
    </button>
  )
}

