import { CheckCircle2, Lightbulb, PencilLine, XCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { LessonTaskCheck } from '../../api/types'
import { isNumericAnswer, parseExercise } from './lessonTasks'

/**
 * Numeric exercise inside a lesson. The server grades the answer and only reveals the worked solution once the
 * answer is right or after two wrong attempts; the hint appears after the first wrong answer.
 */
export function ExerciseWidget({
  payload,
  solved,
  onCheck,
}: {
  payload: string
  solved: boolean
  onCheck?: (answer: string) => Promise<LessonTaskCheck>
}) {
  const spec = parseExercise(payload)
  const [input, setInput] = useState('')
  const [result, setResult] = useState<LessonTaskCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!spec) return <p className="text-sm text-amber-300">Ejercicio mal definido.</p>

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!onCheck || !isNumericAnswer(input)) return
    setChecking(true)
    setError(null)
    try {
      setResult(await onCheck(input))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo comprobar la respuesta.')
    } finally {
      setChecking(false)
    }
  }

  const done = solved || result?.correct === true
  const wrong = result && !result.correct ? result.attempts : 0

  return (
    <div className="not-prose my-6 rounded-2xl border border-amber-300/20 bg-amber-300/[0.04] p-4">
      <p className="eyebrow flex items-center gap-1.5 text-amber-200">
        <PencilLine className="size-3.5" /> Ejercicio
      </p>
      <p className="mt-2 text-sm leading-6 text-mist-100">{spec.question}</p>
      {onCheck ? (
        <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={submit}>
          <label className="sr-only" htmlFor={`exercise-${spec.question}`}>
            Respuesta
          </label>
          <input
            id={`exercise-${spec.question}`}
            inputMode="decimal"
            className="field w-40 font-mono"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            disabled={done || checking}
            placeholder={done ? 'Resuelto' : 'Tu respuesta'}
          />
          {spec.unit ? <span className="text-sm text-mist-300">{spec.unit}</span> : null}
          <button type="submit" className="btn-secondary" disabled={done || checking || !isNumericAnswer(input)}>
            {checking ? 'Comprobando…' : 'Comprobar'}
          </button>
        </form>
      ) : (
        <p className="mt-2 text-xs text-mist-500">Abre la lección para resolverlo.</p>
      )}

      <div aria-live="polite">
        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
        {done ? (
          <p className="mt-3 flex items-start gap-1.5 text-sm text-emerald-300">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <span>
              Correcto.{result?.solution ? <span className="text-mist-300"> {result.solution}</span> : null}
            </span>
          </p>
        ) : wrong ? (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-rose-300">
            <XCircle className="size-4" /> No es correcto{spec.tolerance > 0 ? ` (se admite un ±${spec.tolerance} %)` : ''}.
          </p>
        ) : null}

        {!done && wrong >= 1 && spec.hint ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-amber-200">
            <Lightbulb className="mt-0.5 size-4 shrink-0" /> {spec.hint}
          </p>
        ) : null}

        {!done && result?.solution ? (
          <p className="mt-2 text-sm text-mist-300">Solución: {result.solution} Escribe el resultado para continuar.</p>
        ) : null}
      </div>
    </div>
  )
}
