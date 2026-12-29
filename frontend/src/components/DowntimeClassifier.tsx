import { clsx } from 'clsx'
import { CheckCircle2, CircleAlert, ClipboardList, Lightbulb } from 'lucide-react'
import { useState } from 'react'
import { downtimeReasonLabel, downtimeReasons, formatDuration } from '../lib/format'

export interface StopItem {
  id: string
  /** What the machine reported (alarm text); the operator turns it into a business category. */
  systemReason: string
  durationSeconds: number
  isOpen: boolean
  reasonCode: string | null
  /** Category an experienced operator would choose; drives the feedback after classifying. */
  suggestedCode: string | null
  canClassify: boolean
}

/**
 * Operator task: every stop must get a reason. Unclassified stops are listed first with big buttons;
 * recently classified ones stay visible with feedback when the choice disagrees with the machine message.
 */
export function DowntimeClassifier({
  items,
  onClassify,
  pending = false,
}: {
  items: StopItem[]
  onClassify: (id: string, reasonCode: string) => void
  pending?: boolean
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const mine = items.filter((item) => item.canClassify)
  const open = mine.filter((item) => !item.reasonCode || item.id === editing)
  const classified = mine.filter((item) => item.reasonCode && item.id !== editing).slice(0, 4)

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
        <div>
          <p className="eyebrow">Registro obligatorio</p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-mist-50">
            <ClipboardList className="size-4 text-glow-soft" />
            Motivos de parada
          </h2>
        </div>
        {open.length > 0 ? (
          <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-200">{open.length} sin clasificar</span>
        ) : (
          <span className="chip border-emerald-400/25 bg-emerald-400/10 text-emerald-300">Todo clasificado</span>
        )}
      </div>

      <div className="space-y-3 p-5">
        {mine.length === 0 ? (
          <p className="text-sm text-mist-500">
            Todavía no hay paradas. Cuando la máquina se detenga, tendrás que indicar aquí el motivo.
          </p>
        ) : null}

        {open.map((item) => (
          <div key={item.id} className="rounded-xl border border-amber-400/25 bg-amber-400/[0.05] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-mist-50">
                  <CircleAlert className="mr-1.5 inline size-4 text-amber-300" />
                  La máquina indica: «{item.systemReason}»
                </p>
                <p className="mt-0.5 text-xs text-mist-500">
                  {item.isOpen ? 'Parada en curso · ' : 'Duración · '}
                  <span className="font-mono text-mist-300">{formatDuration(item.durationSeconds)}</span>
                </p>
              </div>
              <span className="text-xs text-amber-200">¿Qué la provocó?</span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {downtimeReasons.map((reason) => (
                <button
                  key={reason.code}
                  type="button"
                  disabled={pending}
                  title={reason.description}
                  onClick={() => {
                    onClassify(item.id, reason.code)
                    setEditing(null)
                  }}
                  className={clsx(
                    'rounded-xl border px-3 py-2.5 text-left text-sm transition disabled:opacity-50',
                    item.reasonCode === reason.code
                      ? 'border-glow/40 bg-glow/10 text-glow-soft'
                      : 'border-white/10 bg-ink-900/70 text-mist-100 hover:border-glow/30 hover:bg-white/[0.04]',
                  )}
                >
                  {reason.label}
                </button>
              ))}
            </div>
          </div>
        ))}

        {classified.map((item) => {
          const mismatch = item.suggestedCode && item.suggestedCode !== item.reasonCode
          return (
            <div key={item.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 text-mist-300">
                  <CheckCircle2 className="size-4 text-emerald-300" />
                  <span className="text-mist-50">{downtimeReasonLabel(item.reasonCode)}</span>
                  <span className="text-xs text-mist-500">
                    «{item.systemReason}» · {formatDuration(item.durationSeconds)}
                  </span>
                </span>
                <button type="button" className="text-xs text-glow-soft hover:underline" onClick={() => setEditing(item.id)}>
                  Cambiar
                </button>
              </div>
              {mismatch ? (
                <p className="mt-2 flex items-start gap-2 text-xs text-amber-200">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0" />
                  Con el mensaje «{item.systemReason}» lo habitual es «{downtimeReasonLabel(item.suggestedCode)}». Una
                  clasificación incorrecta lleva a atacar el problema equivocado.
                </p>
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}
