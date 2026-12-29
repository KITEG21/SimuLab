import { clsx } from 'clsx'
import { Check, Lightbulb, RotateCcw, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../api/queries'
import { formatNumber } from '../lib/format'
import { OeeFactorBar, OeeGauge } from './OeeGauge'

const phases = [
  { title: 'Configura', detail: 'Elige piezas, duración y fallos' },
  { title: 'Produce', detail: 'Controla la sesión en vivo' },
  { title: 'Analiza', detail: 'Interpreta el OEE del lote' },
]

/** Three-step indicator so the learner always knows where they are in a production run. */
export function MachineSteps({ phase }: { phase: 1 | 2 | 3 }) {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {phases.map((item, index) => {
        const step = index + 1
        const done = step < phase
        const current = step === phase
        return (
          <li
            key={item.title}
            className={clsx(
              'flex items-center gap-3 rounded-xl border px-3 py-2.5',
              current && 'border-glow/35 bg-glow/[0.07]',
              done && 'border-emerald-400/20 bg-emerald-400/[0.04]',
              !current && !done && 'border-white/[0.06] bg-white/[0.015]',
            )}
          >
            <span
              className={clsx(
                'flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs',
                current && 'border-glow/50 text-glow-soft',
                done && 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
                !current && !done && 'border-white/10 text-mist-500',
              )}
            >
              {done ? <Check className="size-3.5" /> : step}
            </span>
            <span className="min-w-0">
              <span className={clsx('block text-sm font-semibold', current || done ? 'text-mist-50' : 'text-mist-500')}>
                {item.title}
              </span>
              <span className="hidden truncate text-xs text-mist-500 sm:block">{item.detail}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Picks the weakest OEE factor and tells the learner what usually causes it. */
function adviceFor(oee: { availabilityPct: number; performancePct: number; qualityPct: number }) {
  const factors = [
    {
      value: oee.availabilityPct,
      text: 'La disponibilidad fue tu factor más bajo: las paradas consumieron tiempo de la orden. Una rotura cuesta 20 s; un cambio de herramienta a tiempo, 8 s. Vigila la vibración y cambia antes de que rompa.',
    },
    {
      value: oee.performancePct,
      text: 'El rendimiento fue tu factor más bajo: el ciclo real fue más lento que el ideal (definido con Vc y f al 130 %). Sube primero el avance (desgasta poco, hasta el límite de acabado) y luego la velocidad.',
    },
    {
      value: oee.qualityPct,
      text: 'La calidad fue tu factor más bajo: demasiadas piezas acabaron en scrap. Revisa dos causas: herramienta gastada (cámbiala antes) o avance demasiado alto (Ra fuera del plano).',
    },
  ]
  return factors.reduce((lowest, factor) => (factor.value < lowest.value ? factor : lowest)).text
}

/** Summary shown right after a batch ends, so the run finishes with a takeaway instead of a reset form. */
export function BatchResult({ sessionId, onDismiss }: { sessionId: string; onDismiss: () => void }) {
  const query = useSession(sessionId)
  const detail = query.data
  if (!detail) return null
  const { session, oee } = detail

  return (
    <section className="panel overflow-hidden border-emerald-400/20">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
        <div>
          <p className="eyebrow">Paso 3 · Analiza</p>
          <h2 className="mt-1 text-lg font-semibold text-mist-50">Resultado del lote</h2>
          {session.completionReason ? <p className="mt-1 text-xs text-mist-500">{session.completionReason}</p> : null}
        </div>
        <div className="flex gap-2">
          <Link to="/challenges" className="btn-secondary">
            <Trophy className="size-4" /> Comprobar desafíos
          </Link>
          <button type="button" className="btn-primary" onClick={onDismiss}>
            <RotateCcw className="size-4" /> Lanzar otro lote
          </button>
        </div>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <OeeGauge value={oee.oeePct} size={120} label="OEE" />
        <div className="space-y-3">
          <OeeFactorBar label="Disponibilidad" value={oee.availabilityPct} />
          <OeeFactorBar label="Rendimiento" value={oee.performancePct} />
          <OeeFactorBar label="Calidad" value={oee.qualityPct} />
          <p className="text-xs text-mist-500">
            {formatNumber(session.goodCount)} buenas · {formatNumber(session.scrapCount)} scrap de{' '}
            {formatNumber(session.targetCount)} objetivo
          </p>
        </div>
        <p className="flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2.5 text-sm text-amber-100 sm:col-span-2">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-300" />
          {adviceFor(oee)}
        </p>
      </div>
    </section>
  )
}
