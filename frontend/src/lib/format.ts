export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(value) ? value : 0)
}

export function formatPercent(value: number, digits = 1): string {
  return `${formatNumber(value, digits)}%`
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const formatter = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })

  const abs = Math.abs(seconds)
  if (abs < 60) return formatter.format(seconds, 'second')
  if (abs < 3600) return formatter.format(Math.round(seconds / 60), 'minute')
  if (abs < 86_400) return formatter.format(Math.round(seconds / 3600), 'hour')
  return formatter.format(Math.round(seconds / 86_400), 'day')
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hours > 0) return `${hours} h ${minutes} min`
  if (minutes > 0) return `${minutes} min ${secs} s`
  return `${secs} s`
}

export function formatSeconds(seconds: number): string {
  const value = Math.max(0, seconds)
  return `${formatNumber(value, value < 10 && !Number.isInteger(value) ? 1 : 0)} s`
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, value))
}

export function oeeTone(value: number): 'emerald' | 'amber' | 'rose' {
  if (value >= 80) return 'emerald'
  if (value >= 60) return 'amber'
  return 'rose'
}

export function oeeColor(value: number): string {
  const tone = oeeTone(value)
  if (tone === 'emerald') return '#34d399'
  if (tone === 'amber') return '#fbbf24'
  return '#fb7185'
}

export const faultProfiles = [
  { value: 'none', label: 'No faults', hint: 'Stable production, ideal for learning.' },
  { value: 'random', label: 'Random', hint: 'Unpredictable stops and occasional alarms.' },
  {
    value: 'breakdown',
    label: 'Breakdown',
    hint: 'The mounted tool is already half worn: if you do not change it in time, it breaks and stops the spindle.',
  },
  {
    value: 'quality-drift',
    label: 'Quality drift',
    hint: 'The cutting edge wears fast and scrap grows with wear. Watch the vibration.',
  },
  {
    value: 'planned-maintenance',
    label: 'Maintenance',
    hint: 'Planned stop (includes a tool change): it does not reduce availability.',
  },
] as const

export const difficultyLabels: Record<string, string> = {
  Beginner: 'Beginner',
  Intermediate: 'Intermediate',
  Advanced: 'Advanced',
}

export const levelLabels: Record<string, string> = {
  Beginner: 'Beginner',
  Intermediate: 'Intermediate',
  Advanced: 'Advanced',
}

export const machineTypeLabels: Record<string, string> = {
  Turning: 'Turning',
  Milling: 'Milling',
}

/** Readable labels for backend enum values, so raw states like "NotStarted" never reach the UI. */
export const statusLabels: Record<string, string> = {
  Running: 'Running',
  Paused: 'Paused',
  Idle: 'Idle',
  Offline: 'Offline',
  Alarm: 'Alarm',
  Maintenance: 'Maintenance',
  Pending: 'Pending',
  Completed: 'Completed',
  Stopped: 'Stopped',
  Failed: 'Failed',
  Info: 'Info',
  Warning: 'Warning',
  Critical: 'Critical',
  NotStarted: 'Not started',
  InProgress: 'In progress',
}

export const eventTypeLabels: Record<string, string> = {
  'session.started': 'Session started',
  'session.completed': 'Session completed',
  'state.changed': 'State change',
  'production.cycle': 'Production',
  'alarm.raised': 'Alarm',
  'alarm.cleared': 'Alarm cleared',
  'downtime.started': 'Stop',
  'downtime.ended': 'Stop ended',
  telemetry: 'Telemetry',
  'fault.injected': 'Fault injected',
}

/** Mirror of backend DowntimeReasons.cs (the API validates codes against it). */
export const downtimeReasons = [
  { code: 'breakdown', label: 'Machine breakdown', description: 'Mechanical or electrical failure that requires intervention.' },
  { code: 'jam', label: 'Jam or minor stop', description: 'Short stop: chips, misplaced part, sensor.' },
  { code: 'tooling', label: 'Tooling', description: 'Unplanned tool change or breakage.' },
  { code: 'material', label: 'Material shortage', description: 'The station is waiting for material or parts.' },
  { code: 'maintenance', label: 'Planned maintenance', description: 'Work scheduled in advance.' },
  { code: 'quality', label: 'Quality adjustment', description: 'Stop to correct out-of-tolerance parts.' },
  { code: 'other', label: 'Other', description: 'Cause not listed in the catalogue.' },
] as const

export const downtimeReasonLabel = (code: string | null | undefined) =>
  downtimeReasons.find((reason) => reason.code === code)?.label ?? null
