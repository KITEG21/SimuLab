export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat('es-ES', {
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
  return new Intl.DateTimeFormat('es-ES', {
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
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('es-ES', {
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
  const formatter = new Intl.RelativeTimeFormat('es-ES', { numeric: 'auto' })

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
  { value: 'none', label: 'Sin fallos', hint: 'Producción estable, ideal para aprender.' },
  { value: 'random', label: 'Aleatorio', hint: 'Paradas imprevisibles y alarmas esporádicas.' },
  {
    value: 'breakdown',
    label: 'Avería',
    hint: 'La herramienta montada ya está medio gastada: si no la cambias a tiempo, rompe y para el husillo.',
  },
  {
    value: 'quality-drift',
    label: 'Deriva de calidad',
    hint: 'El filo se gasta rápido y el scrap crece con el desgaste. Vigila la vibración.',
  },
  {
    value: 'planned-maintenance',
    label: 'Mantenimiento',
    hint: 'Parada planificada (incluye cambio de herramienta): no resta disponibilidad.',
  },
] as const

export const difficultyLabels: Record<string, string> = {
  Beginner: 'Inicial',
  Intermediate: 'Intermedio',
  Advanced: 'Avanzado',
}

export const levelLabels: Record<string, string> = {
  Beginner: 'Inicial',
  Intermediate: 'Intermedio',
  Advanced: 'Avanzado',
}

export const machineTypeLabels: Record<string, string> = {
  Turning: 'Torneado',
  Milling: 'Fresado',
}

/** Spanish labels for backend enum values, so raw states like "Idle" never reach the UI. */
export const statusLabels: Record<string, string> = {
  Running: 'En marcha',
  Paused: 'Pausada',
  Idle: 'En espera',
  Offline: 'Desconectada',
  Alarm: 'Alarma',
  Maintenance: 'Mantenimiento',
  Pending: 'Pendiente',
  Completed: 'Completada',
  Stopped: 'Detenida',
  Failed: 'Fallida',
  Info: 'Info',
  Warning: 'Aviso',
  Critical: 'Crítica',
  NotStarted: 'Sin empezar',
  InProgress: 'En curso',
}

export const eventTypeLabels: Record<string, string> = {
  'session.started': 'Sesión iniciada',
  'session.completed': 'Sesión completada',
  'state.changed': 'Cambio de estado',
  'production.cycle': 'Producción',
  'alarm.raised': 'Alarma',
  'alarm.cleared': 'Alarma resuelta',
  'downtime.started': 'Parada',
  'downtime.ended': 'Fin de parada',
  telemetry: 'Telemetría',
  'fault.injected': 'Fallo inyectado',
}

/** Mirror of backend DowntimeReasons.cs (the API validates codes against it). */
export const downtimeReasons = [
  { code: 'breakdown', label: 'Avería de máquina', description: 'Fallo mecánico o eléctrico que obliga a intervenir.' },
  { code: 'jam', label: 'Atasco o microparada', description: 'Parada corta: viruta, pieza mal colocada, sensor.' },
  { code: 'tooling', label: 'Herramienta', description: 'Cambio o rotura de herramienta no previsto.' },
  { code: 'material', label: 'Falta de material', description: 'La estación espera material o piezas.' },
  { code: 'maintenance', label: 'Mantenimiento planificado', description: 'Intervención programada de antemano.' },
  { code: 'quality', label: 'Ajuste por calidad', description: 'Parada para corregir piezas fuera de tolerancia.' },
  { code: 'other', label: 'Otro', description: 'Causa no recogida en el catálogo.' },
] as const

export const downtimeReasonLabel = (code: string | null | undefined) =>
  downtimeReasons.find((reason) => reason.code === code)?.label ?? null
