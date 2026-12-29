import { clsx } from 'clsx'
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { statusLabels } from '../lib/format'

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('size-5 animate-spin text-glow', className)} />
}

export function FullScreenLoader({ label = 'Preparando la fábrica…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-950">
      <div className="relative flex size-14 items-center justify-center rounded-2xl border border-glow/20 bg-glow/5">
        <Spinner className="size-6" />
        <span className="absolute inset-0 rounded-2xl border border-glow/10 motion-safe:animate-ping" />
      </div>
      <p className="text-sm text-mist-500">{label}</p>
    </div>
  )
}

export function LoadingState({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-white/[0.06] bg-ink-900/60 px-6 py-14 text-sm text-mist-500">
      <Spinner className="size-4" />
      {label}
    </div>
  )
}

export function ErrorState({
  title = 'No se pudo cargar la información',
  message,
  onRetry,
}: {
  title?: string
  message?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-rose-400/20 bg-rose-500/[0.04] px-6 py-12 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl bg-rose-500/10">
        <AlertTriangle className="size-5 text-rose-300" />
      </div>
      <div>
        <p className="font-semibold text-mist-100">{title}</p>
        {message ? <p className="mt-1 max-w-md text-sm text-mist-500">{message}</p> : null}
      </div>
      {onRetry ? (
        <button type="button" className="btn-secondary" onClick={onRetry}>
          <RefreshCw className="size-4" />
          Reintentar
        </button>
      ) : null}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-12 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl bg-white/[0.04] text-mist-500">
        {icon ?? <Inbox className="size-5" />}
      </div>
      <div>
        <p className="font-semibold text-mist-100">{title}</p>
        {description ? <p className="mt-1 max-w-md text-sm text-mist-500">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

const statusStyles: Record<string, string> = {
  Running: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  Paused: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  Idle: 'border-white/10 bg-white/[0.04] text-mist-300',
  Offline: 'border-white/10 bg-white/[0.04] text-mist-500',
  Alarm: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  Maintenance: 'border-violet-400/30 bg-violet-400/10 text-violet-300',
  Pending: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  Completed: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  Stopped: 'border-white/10 bg-white/[0.04] text-mist-300',
  Failed: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  Info: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  Warning: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  Critical: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
}

export function StatusPill({
  status,
  label,
  className,
}: {
  status: string
  label?: string
  className?: string
}) {
  const style = statusStyles[status] ?? 'border-white/10 bg-white/[0.04] text-mist-300'
  return (
    <span className={clsx('chip', style, className)}>
      <span
        className={clsx(
          'size-1.5 rounded-full bg-current',
          status === 'Running' && 'motion-safe:animate-pulse',
        )}
      />
      {label ?? statusLabels[status] ?? status}
    </span>
  )
}

const progressTones = {
  glow: 'bg-gradient-to-r from-cyan-400 to-sky-500',
  emerald: 'bg-gradient-to-r from-emerald-400 to-teal-500',
  amber: 'bg-gradient-to-r from-amber-400 to-orange-500',
  rose: 'bg-gradient-to-r from-rose-400 to-red-500',
  violet: 'bg-gradient-to-r from-violet-400 to-fuchsia-500',
} as const

export function ProgressBar({
  value,
  tone = 'glow',
  className,
  showLabel = false,
}: {
  value: number
  tone?: keyof typeof progressTones
  className?: string
  showLabel?: boolean
}) {
  const safe = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  return (
    <div className={clsx('flex items-center gap-3', className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
        <div
          className={clsx('h-full rounded-full transition-[width] duration-700', progressTones[tone])}
          style={{ width: `${safe}%` }}
        />
      </div>
      {showLabel ? (
        <span className="w-10 text-right font-mono text-xs text-mist-300">{safe.toFixed(0)}%</span>
      ) : null}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-mist-50 sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-mist-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

const metricTones = {
  glow: 'text-glow-soft',
  amber: 'text-amber-300',
  emerald: 'text-emerald-300',
  rose: 'text-rose-300',
  violet: 'text-violet-300',
} as const

export function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = 'glow',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  tone?: keyof typeof metricTones
}) {
  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-mist-500">{label}</p>
        {icon ? <span className={clsx('shrink-0', metricTones[tone])}>{icon}</span> : null}
      </div>
      <p className={clsx('stat-value mt-3', metricTones[tone])}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-mist-500">{hint}</p> : null}
    </div>
  )
}

export function StatRow({
  label,
  value,
  accent,
}: {
  label: string
  value: ReactNode
  accent?: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.05] py-2.5 last:border-0">
      <span className="text-sm text-mist-500">{label}</span>
      <span className={clsx('font-mono text-sm font-medium text-mist-100', accent)}>{value}</span>
    </div>
  )
}
