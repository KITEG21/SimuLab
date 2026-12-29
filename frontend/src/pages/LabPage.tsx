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
    return <LoadingState label="Inspeccionando el laboratorio IIoT…" />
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
      toast.push('Copiado al portapapeles', { tone: 'success', description: label })
    } catch {
      toast.push('No se pudo copiar', { tone: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      {tour.active ? <GuidedTour tour={iiotLabTour} onClose={tour.close} /> : null}
      <PageHeader
        eyebrow="Industry 4.0"
        title="Laboratorio IIoT"
        description="Así se comunica una planta conectada: las máquinas publican eventos en un broker MQTT y la plataforma los procesa en tiempo real. Lanza una prueba y síguelos paso a paso."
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
              ? 'Simulador no disponible'
              : embedded
                ? 'Simulador embebido · sin broker'
                : 'Simulador conectado por MQTT'}
          </span>
          </>
        }
      />

      <LabLiveTest eventsTopicPattern={broker.eventsTopicPattern} embedded={embedded} />

      <div data-tour="lab-metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Sesiones completadas"
          value={formatNumber(metrics.sessionsCompleted)}
          icon={<Activity className="size-4" />}
          tone="glow"
        />
        <MetricCard
          label="Tipos de evento"
          value={formatNumber(metrics.distinctEventTypes)}
          hint="Contrato de integración"
          icon={<Workflow className="size-4" />}
          tone="violet"
        />
        <MetricCard
          label="Alarmas registradas"
          value={formatNumber(metrics.alarmCount)}
          icon={<TriangleAlert className="size-4" />}
          tone={metrics.alarmCount > 0 ? 'amber' : 'emerald'}
        />
        <MetricCard
          label="Parada no planificada"
          value={formatDuration(metrics.unplannedDowntimeSeconds)}
          icon={<Server className="size-4" />}
          tone="rose"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section data-tour="lab-broker" className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-4">
              <div>
                <p className="eyebrow">Broker</p>
                <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-mist-50">
                  <Network className="size-4 text-glow-soft" />
                  Capa de mensajería MQTT
                </h2>
              </div>
              <span className="chip border-white/10 bg-white/[0.03] text-mist-500">{broker.transport}</span>
            </div>

            <div className="grid gap-4 p-5 md:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mist-500">
                    Eventos (dispositivo → API)
                  </p>
                  <CopyButton value={broker.eventsTopicPattern} onCopy={copy} />
                </div>
                <code className="mt-2 block overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 px-3.5 py-3 font-mono text-xs text-glow-soft">
                  {broker.eventsTopicPattern}
                </code>
                <p className="mt-1.5 text-xs text-mist-500">
                  Envoltorio JSON con eventId, machineCode, tipo y payload.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mist-500">
                    Comandos (API → dispositivo)
                  </p>
                  <CopyButton value={broker.commandsTopicPattern} onCopy={copy} />
                </div>
                <code className="mt-2 block overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 px-3.5 py-3 font-mono text-xs text-amber-glow">
                  {broker.commandsTopicPattern}
                </code>
                <p className="mt-1.5 text-xs text-mist-500">
                  start, pause, resume, tool-change, stop y reset; start lleva la configuración del lote.
                </p>
              </div>
            </div>

            <div className="border-t border-white/[0.05] px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-xs font-semibold text-mist-300">
                  <Terminal className="size-3.5" />
                  Escucha el flujo desde tu terminal
                </p>
                <CopyButton value={subscribeCommand} onCopy={copy} />
              </div>
              {embedded ? (
                <p className="mt-2 text-xs text-amber-200">
                  Ahora la API corre en modo embebido y no hay broker: este comando solo recibirá eventos si arrancas la
                  plataforma con Docker Compose (modo MQTT).
                </p>
              ) : null}
              <pre className="mt-2 overflow-x-auto rounded-xl border border-white/10 bg-ink-950/90 px-3.5 py-3 font-mono text-xs text-mist-300">
                {subscribeCommand}
              </pre>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <StatRow label="Prefijo de tópicos" value={broker.topicPrefix} />
                <StatRow label="Transporte" value={broker.transport} />
              </div>
            </div>
          </section>

          <section data-tour="lab-pipeline-docs" className="panel overflow-hidden">
            <div className="border-b border-white/[0.05] px-5 py-4">
              <p className="eyebrow">Pipeline</p>
              <h2 className="mt-1 text-lg font-semibold text-mist-50">Del sensor a la pantalla</h2>
            </div>
            <div className="grid gap-3 p-5 md:grid-cols-2">
              {[
                {
                  icon: <Cpu className="size-4" />,
                  title: '1. Simulador CNC',
                  text: 'Genera ciclos, telemetría, alarmas y paradas con perfiles de fallo configurables.',
                },
                {
                  icon: <Radio className="size-4" />,
                  title: '2. Broker MQTT',
                  text: 'Publica en cnc/{máquina}/events y recibe comandos en cnc/{máquina}/commands.',
                },
                {
                  icon: <Database className="size-4" />,
                  title: '3. Ingesta idempotente',
                  text: 'La API valida la clave de ingesta, deduplica por eventId y actualiza el estado de la sesión.',
                },
                {
                  icon: <Server className="size-4" />,
                  title: '4. PostgreSQL + SignalR',
                  text: 'Persistencia histórica y difusión en vivo de eventos, telemetría y OEE al frontend.',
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
                <p className="eyebrow">Tráfico</p>
                <h2 className="mt-1 text-lg font-semibold text-mist-50">Eventos industriales recientes</h2>
              </div>
              <Link to="/machines" className="inline-flex items-center gap-1 text-xs font-semibold text-glow-soft hover:underline">
                Ver máquinas
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="max-h-[420px] overflow-y-auto px-5">
              {events.length === 0 ? (
                <EmptyState
                  title="Sin eventos recientes"
                  description="Inicia una simulación para poblar el bus de eventos."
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
              <p className="eyebrow">Dispositivos</p>
              <h2 className="mt-1 text-sm font-semibold text-mist-100">Nodos de la planta</h2>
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
                    <span>{machine.lastEventAt ? `Último evento ${relativeTime(machine.lastEventAt)}` : 'Sin eventos'}</span>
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
              <h2 className="text-sm font-semibold text-mist-100">Contrato del evento</h2>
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
              Los tipos disponibles son session.started, state.changed, production.cycle, alarm.raised, alarm.cleared,
              downtime.started, downtime.ended, telemetry, session.completed y fault.injected.
            </p>
          </section>

          <section data-tour="lab-ingest" className="panel p-5">
            <p className="eyebrow">Ingesta segura</p>
            <p className="mt-2 text-xs leading-5 text-mist-500">
              Por HTTP, <code className="font-mono text-glow-soft">/api/ingest/events</code> exige la cabecera{' '}
              <code className="font-mono text-glow-soft">X-Ingest-Key</code>. Por MQTT, el broker no admite clientes
              anónimos: cada rol tiene su cuenta y una ACL por tema (solo el simulador puede publicar eventos; la cuenta{' '}
              <code className="font-mono text-mist-300">lab</code> solo puede leerlos). Los eventId repetidos se ignoran
              para mantener la idempotencia.
            </p>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-mist-500">Sesiones activas</span>
              <span className="font-mono text-mist-100">
                {machines.filter((machine) => machine.activeSession).length}/{machines.length}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-mist-500">Calidad media</span>
              <span className="font-mono text-mist-100">{metrics.qualityPct.toFixed(1)}%</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-mist-500">Mejor OEE</span>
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
      title="Copiar"
    >
      <Copy className="size-3" />
      Copiar
    </button>
  )
}

