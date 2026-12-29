import { clsx } from 'clsx'
import {
  Activity,
  AlertTriangle,
  BellOff,
  CheckCircle2,
  CirclePause,
  CirclePlay,
  Gauge,
  Package,
  Radio,
  TimerOff,
  Wrench,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { formatTime, statusLabels } from '../lib/format'

export interface FeedEvent {
  eventId: string
  machineCode?: string
  type: string
  occurredAt: string
  data: Record<string, unknown>
}

const eventMeta: Record<string, { label: string; icon: ReactNode; className: string }> = {
  'session.started': {
    label: 'Session started',
    icon: <CirclePlay className="size-3.5" />,
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  'session.completed': {
    label: 'Session completed',
    icon: <CheckCircle2 className="size-3.5" />,
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  'state.changed': {
    label: 'State change',
    icon: <Activity className="size-3.5" />,
    className: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  },
  'production.cycle': {
    label: 'Production',
    icon: <Package className="size-3.5" />,
    className: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300',
  },
  'alarm.raised': {
    label: 'Alarm',
    icon: <AlertTriangle className="size-3.5" />,
    className: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  },
  'alarm.cleared': {
    label: 'Alarm cleared',
    icon: <BellOff className="size-3.5" />,
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  'downtime.started': {
    label: 'Stop',
    icon: <CirclePause className="size-3.5" />,
    className: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  },
  'downtime.ended': {
    label: 'Stop ended',
    icon: <TimerOff className="size-3.5" />,
    className: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  telemetry: {
    label: 'Telemetry',
    icon: <Gauge className="size-3.5" />,
    className: 'border-white/10 bg-white/[0.04] text-mist-300',
  },
  'fault.injected': {
    label: 'Fault injected',
    icon: <Zap className="size-3.5" />,
    className: 'border-violet-400/30 bg-violet-400/10 text-violet-300',
  },
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function summarizeEvent(event: FeedEvent): string {
  const data = event.data ?? {}

  switch (event.type) {
    case 'production.cycle': {
      const count = asNumber(data.count) ?? 0
      const scrap = asNumber(data.scrapCount) ?? 0
      return `${count} part${count === 1 ? '' : 's'}${scrap > 0 ? ` · ${scrap} scrap` : ''}`
    }
    case 'alarm.raised': {
      const code = typeof data.code === 'string' ? data.code : 'ALARM'
      const message = typeof data.message === 'string' ? data.message : ''
      return `${code}${message ? ` · ${message}` : ''}`
    }
    case 'alarm.cleared':
      return typeof data.code === 'string' ? `${data.code} cleared` : 'Alarm cleared'
    case 'downtime.started': {
      const reason = typeof data.reason === 'string' ? data.reason : 'Stop'
      const category = typeof data.category === 'string' ? ` · ${data.category}` : ''
      return `${reason}${category}`
    }
    case 'downtime.ended':
      return typeof data.reason === 'string' ? `Resumed · ${data.reason}` : 'Production resumed'
    case 'telemetry': {
      const rpm = asNumber(data.spindleRpm)
      const load = asNumber(data.loadPct)
      const parts: string[] = []
      if (rpm !== null) parts.push(`${Math.round(rpm)} rpm`)
      if (load !== null) parts.push(`load ${load.toFixed(0)}%`)
      return parts.join(' · ') || 'Process data'
    }
    case 'session.started': {
      const target = asNumber(data.targetCount)
      return target !== null ? `Target: ${target} parts` : 'New session'
    }
    case 'session.completed': {
      const total = asNumber(data.totalCount)
      const reason = typeof data.reason === 'string' ? data.reason : 'Finished'
      return `${reason}${total !== null ? ` · ${total} parts` : ''}`
    }
    case 'state.changed':
      return typeof data.state === 'string' ? `State: ${statusLabels[data.state] ?? data.state}` : 'State change'
    case 'fault.injected':
      return typeof data.fault === 'string' ? data.fault : 'Fault injected'
    default:
      return event.type
  }
}

export function EventFeed({
  events,
  emptyLabel = 'No events yet. Start a simulation to see the live stream.',
  compact = false,
}: {
  events: FeedEvent[]
  emptyLabel?: string
  compact?: boolean
}) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center">
        <Radio className="size-5 text-mist-500" />
        <p className="text-sm text-mist-500">{emptyLabel}</p>
      </div>
    )
  }

  return (
    <ol className="divide-y divide-white/[0.05]">
      {events.map((event) => {
        const meta = eventMeta[event.type] ?? {
          label: event.type,
          icon: <Wrench className="size-3.5" />,
          className: 'border-white/10 bg-white/[0.04] text-mist-300',
        }

        return (
          <li key={event.eventId} className="flex items-start gap-3 py-3">
            <span
              className={clsx(
                'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border',
                meta.className,
              )}
            >
              {meta.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-mist-100">{meta.label}</span>
                {event.machineCode ? (
                  <span className="font-mono text-xs uppercase tracking-wider text-mist-500">
                    {event.machineCode}
                  </span>
                ) : null}
                <span className="ml-auto font-mono text-xs text-mist-500">
                  {formatTime(event.occurredAt)}
                </span>
              </div>
              {!compact ? (
                <p className="mt-0.5 truncate text-xs text-mist-500">{summarizeEvent(event)}</p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
