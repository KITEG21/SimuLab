import { downtimeReasonLabel, formatDuration } from '../lib/format'

const UNCLASSIFIED = '__unclassified'

/**
 * Downtime Pareto: lost time per reason, largest first. This is the chart a supervisor uses to decide
 * which problem to attack, and it only works if operators classify their stops.
 */
export function LossPareto({ items }: { items: { reasonCode: string | null; durationSeconds: number }[] }) {
  const totals = new Map<string, number>()
  for (const item of items) {
    const key = item.reasonCode ?? UNCLASSIFIED
    totals.set(key, (totals.get(key) ?? 0) + item.durationSeconds)
  }
  const rows = [...totals].sort((a, b) => b[1] - a[1])
  const total = rows.reduce((sum, [, seconds]) => sum + seconds, 0)
  const unclassified = totals.get(UNCLASSIFIED) ?? 0

  if (rows.length === 0) {
    return <p className="text-sm text-mist-500">Sin paradas registradas: no hay pérdidas de disponibilidad que analizar.</p>
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2.5">
        {rows.map(([code, seconds]) => {
          const share = total > 0 ? (seconds / total) * 100 : 0
          const isUnclassified = code === UNCLASSIFIED
          return (
            <li key={code}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className={isUnclassified ? 'text-mist-500 italic' : 'text-mist-100'}>
                  {isUnclassified ? 'Sin clasificar' : downtimeReasonLabel(code) ?? code}
                </span>
                <span className="font-mono text-mist-300">
                  {formatDuration(seconds)} · {share.toFixed(0)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className={isUnclassified ? 'h-full rounded-full bg-mist-700' : 'h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500'}
                  style={{ width: `${share}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-mist-500">
        Total parado: <span className="font-mono text-mist-300">{formatDuration(total)}</span>
        {unclassified > 0
          ? ` · ${Math.round((unclassified / total) * 100)}% sin motivo: pide al operario que clasifique las paradas para saber qué mejorar.`
          : ' · Ataca primero la barra más larga.'}
      </p>
    </div>
  )
}
