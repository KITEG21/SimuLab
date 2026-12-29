import { AlertTriangle, CheckCircle2, Send, Target, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LessonTaskCheck } from '../../api/types'
import { parseGcode, type GcodeMode, type Point3 } from '../../lib/gcode'

const DEFAULT_PROGRAM = `G21 G90
G00 X0 Y0 Z10.
G00 X10. Y10.
G01 Z-1. F150.
G01 X60. F600.
G01 Y40.
G01 X10.
G01 Y10.
G00 Z10.`

type Goal = 'sin-avisos' | 'trayectoria'

/**
 * Leading `@` lines configure the viewer: `@torno` switches to lathe mode (XZ plane, X in diameter) and
 * `@objetivo …` turns it into a task graded by the server:
 * - `sin-avisos`: fix the program until no warning is left, without changing what it machines.
 * - `trayectoria`: write the program that machines the plan. The server sends the plan as `@plano` polylines
 *   (viewer points «x,y,z»); the reference program itself never reaches the browser.
 */
function splitPayload(payload: string | undefined): { mode: GcodeMode; goal: Goal | null; plan: Point3[][]; program: string } {
  const lines = (payload?.trim() ?? '').split(/\r?\n/)
  let mode: GcodeMode = 'mill'
  let goal: Goal | null = null
  const plan: Point3[][] = []
  while (lines.length > 0 && lines[0].trim().startsWith('@')) {
    const directive = lines.shift()!.trim()
    const lower = directive.toLowerCase()
    if (lower === '@torno') mode = 'lathe'
    else if (lower.startsWith('@objetivo')) goal = lower.endsWith('trayectoria') ? 'trayectoria' : 'sin-avisos'
    else if (lower.startsWith('@plano ')) {
      plan.push(
        directive
          .slice('@plano '.length)
          .trim()
          .split(/\s+/)
          .map((point) => {
            const [x, y, z] = point.split(',').map(Number)
            return { x, y, z }
          }),
      )
    }
    // `@id` is the task key added by the server; it is not part of the program.
  }
  const program = lines.join('\n').trim()
  return { mode, goal, plan, program: program || (goal ? '' : DEFAULT_PROGRAM) }
}

function formatSeconds(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return m > 0 ? `${m} min ${s} s` : `${s} s`
}

export function GcodeViewer({
  initialProgram,
  solved = false,
  onCheck,
  readOnly = false,
  hideTime = false,
  caption,
}: {
  initialProgram?: string
  solved?: boolean
  /** Sends the program to the server for grading. Only lesson tasks (`@objetivo`) use it. */
  onCheck?: (program: string) => Promise<LessonTaskCheck>
  readOnly?: boolean
  hideTime?: boolean
  caption?: string
}) {
  const initial = useMemo(() => splitPayload(initialProgram), [initialProgram])
  const mode = initial.mode
  const lathe = mode === 'lathe'
  const [program, setProgram] = useState(initial.program)
  const result = useMemo(() => parseGcode(program, mode), [program, mode])
  const [rawStep, setStep] = useState<number | null>(null)
  const [check, setCheck] = useState<LessonTaskCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState<string | null>(null)

  async function submit() {
    if (!onCheck) return
    setChecking(true)
    setCheckError(null)
    try {
      setCheck(await onCheck(program))
    } catch (cause) {
      setCheckError(cause instanceof Error ? cause.message : 'No se pudo comprobar el programa.')
    } finally {
      setChecking(false)
    }
  }

  const total = result.segments.length
  const step = Math.min(rawStep ?? total, total)
  // The view must fit both the learner's toolpath and the plan to machine.
  const planPoints = initial.plan.flat()
  const bounds = {
    minX: Math.min(result.bounds.minX, ...planPoints.map((p) => p.x)),
    maxX: Math.max(result.bounds.maxX, ...planPoints.map((p) => p.x)),
    minY: Math.min(result.bounds.minY, ...planPoints.map((p) => p.y)),
    maxY: Math.max(result.bounds.maxY, ...planPoints.map((p) => p.y)),
  }
  const pad = 8
  const width = Math.max(bounds.maxX - bounds.minX, 20) + pad * 2
  const height = Math.max(bounds.maxY - bounds.minY, 20) + pad * 2
  const sx = (x: number) => x - bounds.minX + pad
  const sy = (y: number) => height - (y - bounds.minY + pad)

  const current = step > 0 ? result.segments[step - 1] : null
  const tool = current ? current.points[current.points.length - 1] : { x: 0, y: 0, z: 0 }
  const lineWidth = Math.max(width, height) / 220

  const cutColor = (z: number) => (lathe || z < 0 ? '#fbbf24' : '#22d3ee')

  return (
    <div className="not-prose my-6 space-y-3 rounded-2xl border border-glow/15 bg-ink-900/70 p-4">
      <p className="eyebrow">{caption ?? (lathe ? 'Visor interactivo de G-code · torno' : 'Visor interactivo de G-code')}</p>
      {initial.goal ? (
        <p className={solved ? 'flex items-center gap-1.5 text-sm text-emerald-300' : 'flex items-center gap-1.5 text-sm text-amber-200'}>
          {solved ? <CheckCircle2 className="size-4 shrink-0" /> : <Target className="size-4 shrink-0" />}
          {solved
            ? 'Objetivo cumplido: el servidor ha comprobado tu programa.'
            : initial.goal === 'trayectoria'
              ? 'Objetivo: escribe el programa que mecaniza el plano (trazo verde), sin avisos.'
              : 'Objetivo: corrige el programa hasta que no queden avisos, sin cambiar lo que mecaniza.'}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <textarea
          aria-label="Programa G-code"
          spellCheck={false}
          className="h-64 w-full resize-y rounded-xl border border-white/10 bg-ink-950 p-3 font-mono text-xs text-mist-100 focus:border-glow/50 focus:outline-none"
          value={program}
          readOnly={readOnly}
          onChange={(event) => {
            setProgram(event.target.value)
            setStep(null)
          }}
        />
        <div className="space-y-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-64 w-full rounded-xl border border-white/10 bg-ink-950"
            role="img"
            aria-label={lathe ? 'Perfil en el plano XZ (Z horizontal, radio vertical)' : 'Vista en planta (XY) de la trayectoria'}
          >
            {lathe ? (
              <line
                x1={0}
                x2={width}
                y1={sy(0)}
                y2={sy(0)}
                stroke="#8592ab"
                strokeWidth={lineWidth * 0.6}
                strokeDasharray={`${lineWidth * 6} ${lineWidth * 2} ${lineWidth} ${lineWidth * 2}`}
              />
            ) : null}
            {initial.plan.map((points, i) => (
              <polyline
                key={`plan-${i}`}
                fill="none"
                points={points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
                stroke="#34d399"
                strokeOpacity={0.35}
                strokeWidth={lineWidth * 4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {result.segments.slice(0, step).map((segment, i) => (
              <polyline
                key={i}
                fill="none"
                points={segment.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
                stroke={segment.kind === 'rapid' ? '#8592ab' : cutColor(segment.points[segment.points.length - 1].z)}
                strokeWidth={lineWidth}
                strokeDasharray={segment.kind === 'rapid' ? `${lineWidth * 3} ${lineWidth * 3}` : undefined}
                strokeLinejoin="round"
                opacity={i === step - 1 ? 1 : 0.75}
              />
            ))}
            <circle cx={sx(tool.x)} cy={sy(tool.y)} r={lineWidth * 3} fill="#f43f5e" />
          </svg>
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Paso del programa"
              className="flex-1 accent-cyan-400"
              min={0}
              max={total}
              value={step}
              onChange={(event) => setStep(Number(event.target.value))}
            />
            <span className="w-24 text-right font-mono text-xs text-mist-300">
              {step}/{total}
            </span>
          </div>
          <p className="font-mono text-xs text-mist-500">
            {lathe
              ? `Herramienta: X${(tool.y * 2).toFixed(1)} (Ø) Z${tool.x.toFixed(1)}`
              : `Herramienta: X${tool.x.toFixed(1)} Y${tool.y.toFixed(1)} Z${tool.z.toFixed(1)}`}
            {current ? ` · línea ${current.line} · ${current.kind === 'rapid' ? 'G00 rápido' : 'corte'}` : ''}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="chip border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-200">
          Corte: {result.cutLength.toFixed(1)} mm
        </span>
        <span className="chip border-white/10 bg-white/[0.04] text-mist-300">
          Rápidos: {result.rapidLength.toFixed(1)} mm
        </span>
        {hideTime ? null : (
          <span className="chip border-amber-400/20 bg-amber-400/[0.06] text-amber-200">
            Tiempo estimado: {result.seconds == null ? 'sin datos de rpm' : formatSeconds(result.seconds)}
          </span>
        )}
        <span className="chip border-white/10 bg-white/[0.04] text-mist-500">
          {lathe
            ? 'Gris discontinuo = G00 · ámbar = corte · línea de trazos = eje de la pieza (Z → , radio ↑)'
            : 'Gris discontinuo = G00 · cian = corte sobre la pieza · ámbar = corte dentro del material'}
          {initial.plan.length > 0 ? ' · verde = plano que debes mecanizar' : ''}
        </span>
      </div>

      {result.warnings.length > 0 ? (
        <ul className="space-y-1">
          {result.warnings.map((warning, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-amber-300">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              Línea {warning.line}: {warning.message}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-emerald-300">Sin avisos: el visor no detecta problemas evidentes (no sustituye a la simulación del control).</p>
      )}

      {initial.goal ? (
        <div className="space-y-2 border-t border-white/[0.06] pt-3" aria-live="polite">
          {onCheck ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="btn-secondary"
                disabled={checking || result.warnings.length > 0 || program.trim() === ''}
                onClick={() => void submit()}
              >
                <Send className="size-3.5" />
                {checking ? 'Comprobando…' : 'Comprobar programa'}
              </button>
              {result.warnings.length > 0 ? (
                <span className="text-xs text-mist-500">Corrige los avisos para poder enviarlo.</span>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-mist-500">Abre la lección para comprobar el programa.</p>
          )}
          {checkError ? <p className="text-sm text-rose-300">{checkError}</p> : null}
          {check ? (
            check.correct ? (
              <p className="flex items-start gap-1.5 text-sm text-emerald-300">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Correcto: tu programa mecaniza lo previsto.
              </p>
            ) : (
              <p className="flex items-start gap-1.5 text-sm text-rose-300">
                <XCircle className="mt-0.5 size-4 shrink-0" /> {check.feedback ?? 'El programa no cumple el objetivo.'}
              </p>
            )
          ) : null}
          {check?.solution ? (
            <details className="text-sm text-mist-300">
              <summary className="cursor-pointer text-xs font-semibold text-mist-100">
                {check.correct ? 'Compara con la solución de referencia' : 'Ver una solución de referencia'}
              </summary>
              <pre className="mt-2 overflow-x-auto rounded-xl border border-white/10 bg-ink-950 p-3 font-mono text-xs text-mist-100">
                {check.solution}
              </pre>
            </details>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
