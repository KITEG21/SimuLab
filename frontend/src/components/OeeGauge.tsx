import { clsx } from 'clsx'
import { clampPercent, oeeColor, oeeTone } from '../lib/format'

export function OeeGauge({
  value,
  size = 132,
  label = 'OEE',
  sublabel,
  className,
}: {
  value: number
  size?: number
  label?: string
  sublabel?: string
  className?: string
}) {
  const safe = clampPercent(value)
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - safe / 100)
  const color = oeeColor(safe)
  const tone = oeeTone(safe)

  return (
    <div className={clsx('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 140 140" className="size-full -rotate-90">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="11" />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700"
          style={{ filter: `drop-shadow(0 0 8px ${color}55)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={clsx(
            'font-mono text-2xl font-semibold tracking-tight',
            tone === 'emerald' && 'text-emerald-300',
            tone === 'amber' && 'text-amber-300',
            tone === 'rose' && 'text-rose-300',
          )}
        >
          {safe.toFixed(1)}%
        </span>
        <span className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-mist-500">{label}</span>
        {sublabel ? <span className="mt-1 text-xs text-mist-500">{sublabel}</span> : null}
      </div>
    </div>
  )
}

export function OeeFactorBar({
  label,
  value,
  hint,
}: {
  label: string
  value: number
  hint?: string
}) {
  const safe = clampPercent(value)
  const color = oeeColor(safe)
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-mist-300">{label}</span>
        <span className="font-mono text-mist-100">{safe.toFixed(1)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{ width: `${safe}%`, backgroundColor: color }}
        />
      </div>
      {hint ? <p className="mt-1.5 text-xs text-mist-500">{hint}</p> : null}
    </div>
  )
}
