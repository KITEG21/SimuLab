import { clsx } from 'clsx'
import { ArrowRight, Cpu, Database, MonitorSmartphone, Network, Play, Radio, Server } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMachines, useStartSession } from '../api/queries'
import { eventTypeLabels, faultProfiles, relativeTime } from '../lib/format'
import { useRealtime } from '../realtime/realtime-context'
import { useToast } from './toast-context'
import { ProgressBar, StatusPill } from './ui'

const QUICK_TEST = { targetCount: 12, plannedMinutes: 3 }

const stages = [
  { icon: Cpu, title: 'Simulator', detail: 'generates the event' },
  { icon: Radio, title: 'MQTT broker', detail: 'publishes it on a topic' },
  { icon: Server, title: 'API · ingestion', detail: 'validates and deduplicates' },
  { icon: Database, title: 'PostgreSQL + SignalR', detail: 'stores and broadcasts' },
  { icon: MonitorSmartphone, title: 'Your screen', detail: 'shows it here' },
]

/**
 * Hands-on part of the IIoT lab: launch a short batch, watch each event travel through the pipeline
 * and inspect the exact JSON envelope that crossed the broker.
 */
export function LabLiveTest({ eventsTopicPattern, embedded = false }: { eventsTopicPattern: string; embedded?: boolean }) {
  const machinesQuery = useMachines()
  const machines = machinesQuery.data ?? []
  const realtime = useRealtime()
  const toast = useToast()

  const [chosenId, setChosenId] = useState<string | null>(null)
  const [profile, setProfile] = useState('random')
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const machine =
    machines.find((item) => item.id === chosenId) ?? machines.find((item) => !item.activeSession) ?? machines[0]
  const startSession = useStartSession(machine?.id ?? '')
  const busy = Boolean(machine?.activeSession)

  const events = realtime.events
  const latest = events[0]
  const types = [...new Set(events.map((event) => event.type))]
  const visible = typeFilter ? events.filter((event) => event.type === typeFilter) : events
  const selected = visible.find((event) => event.eventId === selectedId) ?? visible[0]

  function launch() {
    if (!machine) return
    startSession.mutate(
      { ...QUICK_TEST, faultProfile: profile, cuttingSpeedPct: 100, feedPct: 100, simulationSpeed: 1 },
      {
        onSuccess: () =>
          toast.push('Test started', {
            tone: 'success',
            description: `${machine.name} will produce ${QUICK_TEST.targetCount} parts. Watch the events arrive.`,
          }),
        onError: (error) =>
          toast.push('Could not start the test', {
            tone: 'error',
            description: error instanceof Error ? error.message : undefined,
          }),
      },
    )
  }

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
        <div>
          <p className="eyebrow">Try it</p>
          <h2 className="mt-1 text-lg font-semibold text-mist-50">Follow an event from the machine to your screen</h2>
          <p className="mt-1 max-w-2xl text-sm text-mist-500">
            Run a short batch and watch each event travel through the pipeline. Click any event to see the exact
            JSON message that went through the broker.
          </p>
        </div>
        <span
          className={clsx(
            'chip',
            realtime.connected
              ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
              : 'border-amber-400/25 bg-amber-400/10 text-amber-300',
          )}
        >
          <span className="size-1.5 rounded-full bg-current" />
          {realtime.connected ? 'Receiving live' : 'Connecting…'}
        </span>
      </div>

      <div className="space-y-5 p-5">
        {/* 1 · launch */}
        <div data-tour="lab-launch" className="flex flex-wrap items-end gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
          <label className="text-xs text-mist-300">
            Machine
            <select
              className="mt-1 block rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-sm text-mist-100"
              value={machine?.id ?? ''}
              onChange={(event) => setChosenId(event.target.value)}
            >
              {machines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} {item.activeSession ? '(running)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-mist-300">
            Fault profile
            <select
              className="mt-1 block rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-sm text-mist-100"
              value={profile}
              onChange={(event) => setProfile(event.target.value)}
            >
              {faultProfiles.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn-primary"
            onClick={launch}
            disabled={!machine || busy || startSession.isPending}
          >
            <Play className="size-4" />
            {startSession.isPending ? 'Starting…' : `Run quick test (${QUICK_TEST.targetCount} parts)`}
          </button>
          {machine?.activeSession ? (
            <div className="flex min-w-56 flex-1 items-center gap-3">
              <StatusPill status={machine.activeSession.status} />
              <ProgressBar className="flex-1" value={machine.activeSession.progressPercent} showLabel />
              <Link to={`/machines/${machine.id}`} className="text-xs font-semibold text-glow-soft hover:underline">
                Control
              </Link>
            </div>
          ) : (
            <p className="flex-1 text-xs text-mist-500">
              {faultProfiles.find((item) => item.value === profile)?.hint} It takes about {QUICK_TEST.plannedMinutes} min.
            </p>
          )}
        </div>

        {/* 2 · pipeline */}
        <div data-tour="lab-pipeline">
          <div className="mb-2 flex items-center justify-between text-xs text-mist-500">
            <span>Path of the latest event</span>
            <span>
              {latest ? (
                <>
                  <span className="text-mist-100">{eventTypeLabels[latest.type] ?? latest.type}</span> ·{' '}
                  {latest.machineCode} · {relativeTime(latest.occurredAt)}
                </>
              ) : (
                'No event has arrived during this visit yet'
              )}
            </span>
          </div>
          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-5">
            {stages.map((stage, index) => {
              const Icon = stage.icon
              const skipped = embedded && stage.title === 'MQTT broker'
              return (
                <li
                  // Re-keying on each event restarts the one-shot flash animation.
                  key={`${stage.title}-${latest?.eventId ?? 'idle'}`}
                  style={{ animationDelay: `${index * 160}ms` }}
                  className={clsx(
                    'relative rounded-xl border border-white/[0.07] bg-white/[0.02] p-3',
                    latest && !skipped && 'motion-safe:animate-flash',
                    skipped && 'border-dashed opacity-50',
                  )}
                >
                  <Icon className="size-4 text-glow-soft" />
                  <p className="mt-2 text-xs font-semibold text-mist-100">{stage.title}</p>
                  <p className="text-xs text-mist-500">
                    {skipped ? 'not used in embedded mode: the event goes straight to the API' : stage.detail}
                  </p>
                  {index < stages.length - 1 ? (
                    <ArrowRight className="absolute -right-2.5 top-1/2 hidden size-4 -translate-y-1/2 text-mist-700 sm:block" />
                  ) : null}
                </li>
              )
            })}
          </ol>
        </div>

        {/* 3 · inspector */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div data-tour="lab-events">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-mist-500">Live events ({events.length})</span>
              {types.length > 1 ? (
                <>
                  <FilterChip active={typeFilter === null} onClick={() => setTypeFilter(null)}>
                    All
                  </FilterChip>
                  {types.map((type) => (
                    <FilterChip key={type} active={typeFilter === type} onClick={() => setTypeFilter(type)}>
                      {eventTypeLabels[type] ?? type}
                    </FilterChip>
                  ))}
                </>
              ) : null}
            </div>
            {visible.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-mist-500">
                Run a quick test and the events will appear here as soon as the API receives them.
              </p>
            ) : (
              <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {visible.map((event) => (
                  <li key={event.eventId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(event.eventId)}
                      className={clsx(
                        'flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-xs transition',
                        selected?.eventId === event.eventId
                          ? 'border-glow/40 bg-glow/[0.08] text-mist-50'
                          : 'border-white/[0.05] text-mist-300 hover:bg-white/[0.03]',
                      )}
                    >
                      <span className="truncate">
                        <span className="font-medium">{eventTypeLabels[event.type] ?? event.type}</span>
                        <span className="ml-2 font-mono text-xs text-mist-500">{event.machineCode}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-mist-500">
                        {new Date(event.occurredAt).toLocaleTimeString('en-US')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div data-tour="lab-json" className="min-w-0">
            <p className="mb-2 flex items-center gap-1.5 text-xs text-mist-500">
              <Network className="size-3.5" />
              {selected ? (
                <>
                  Topic: <code className="font-mono text-glow-soft">{selected.topic || eventsTopicPattern}</code>
                </>
              ) : (
                'Selected message'
              )}
            </p>
            <pre className="max-h-72 overflow-auto rounded-xl border border-white/10 bg-ink-950 p-4 font-mono text-xs leading-5 text-mist-100">
              {selected
                ? JSON.stringify(
                    {
                      eventId: selected.eventId,
                      machineCode: selected.machineCode,
                      sessionId: selected.sessionId,
                      type: selected.type,
                      occurredAt: selected.occurredAt,
                      data: selected.data,
                    },
                    null,
                    2,
                  )
                : '// Select an event to see its content'}
            </pre>
          </div>
        </div>
      </div>
    </section>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'chip cursor-pointer',
        active ? 'border-glow/40 bg-glow/10 text-glow-soft' : 'border-white/10 bg-white/[0.03] text-mist-500 hover:text-mist-300',
      )}
    >
      {children}
    </button>
  )
}
