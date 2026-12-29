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
  { icon: Cpu, title: 'Simulador', detail: 'genera el evento' },
  { icon: Radio, title: 'Broker MQTT', detail: 'lo publica en un tópico' },
  { icon: Server, title: 'API · ingesta', detail: 'valida y deduplica' },
  { icon: Database, title: 'PostgreSQL + SignalR', detail: 'guarda y difunde' },
  { icon: MonitorSmartphone, title: 'Tu pantalla', detail: 'lo muestra aquí' },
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
          toast.push('Prueba lanzada', {
            tone: 'success',
            description: `${machine.name} producirá ${QUICK_TEST.targetCount} piezas. Mira cómo llegan los eventos.`,
          }),
        onError: (error) =>
          toast.push('No se pudo lanzar la prueba', {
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
          <p className="eyebrow">Pruébalo</p>
          <h2 className="mt-1 text-lg font-semibold text-mist-50">Sigue un evento de la máquina a tu pantalla</h2>
          <p className="mt-1 max-w-2xl text-sm text-mist-500">
            Lanza un lote corto y observa cómo cada evento atraviesa el pipeline. Pulsa cualquier evento para ver el
            mensaje JSON exacto que viajó por el broker.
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
          {realtime.connected ? 'Recibiendo en directo' : 'Conectando…'}
        </span>
      </div>

      <div className="space-y-5 p-5">
        {/* 1 · launch */}
        <div data-tour="lab-launch" className="flex flex-wrap items-end gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
          <label className="text-xs text-mist-300">
            Máquina
            <select
              className="mt-1 block rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-sm text-mist-100"
              value={machine?.id ?? ''}
              onChange={(event) => setChosenId(event.target.value)}
            >
              {machines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} {item.activeSession ? '(en marcha)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-mist-300">
            Perfil de fallo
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
            {startSession.isPending ? 'Lanzando…' : `Lanzar prueba rápida (${QUICK_TEST.targetCount} piezas)`}
          </button>
          {machine?.activeSession ? (
            <div className="flex min-w-56 flex-1 items-center gap-3">
              <StatusPill status={machine.activeSession.status} />
              <ProgressBar className="flex-1" value={machine.activeSession.progressPercent} showLabel />
              <Link to={`/machines/${machine.id}`} className="text-xs font-semibold text-glow-soft hover:underline">
                Controlar
              </Link>
            </div>
          ) : (
            <p className="flex-1 text-xs text-mist-500">
              {faultProfiles.find((item) => item.value === profile)?.hint} Dura unos {QUICK_TEST.plannedMinutes} min.
            </p>
          )}
        </div>

        {/* 2 · pipeline */}
        <div data-tour="lab-pipeline">
          <div className="mb-2 flex items-center justify-between text-xs text-mist-500">
            <span>Recorrido del último evento</span>
            <span>
              {latest ? (
                <>
                  <span className="text-mist-100">{eventTypeLabels[latest.type] ?? latest.type}</span> ·{' '}
                  {latest.machineCode} · {relativeTime(latest.occurredAt)}
                </>
              ) : (
                'Aún no ha llegado ningún evento en esta visita'
              )}
            </span>
          </div>
          <ol className="grid gap-2 sm:grid-cols-5">
            {stages.map((stage, index) => {
              const Icon = stage.icon
              const skipped = embedded && stage.title === 'Broker MQTT'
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
                    {skipped ? 'no se usa en modo embebido: el evento va directo a la API' : stage.detail}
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
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div data-tour="lab-events">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-mist-500">Eventos en directo ({events.length})</span>
              {types.length > 1 ? (
                <>
                  <FilterChip active={typeFilter === null} onClick={() => setTypeFilter(null)}>
                    Todos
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
                Lanza una prueba rápida y los eventos aparecerán aquí en cuanto la API los reciba.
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
                        {new Date(event.occurredAt).toLocaleTimeString('es-ES')}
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
                  Tópico: <code className="font-mono text-glow-soft">{selected.topic || eventsTopicPattern}</code>
                </>
              ) : (
                'Mensaje seleccionado'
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
                : '// Selecciona un evento para ver su contenido'}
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
