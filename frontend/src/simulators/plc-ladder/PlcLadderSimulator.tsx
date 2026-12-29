import { clsx } from 'clsx'
import { Pause, Play, SkipForward, StepForward } from 'lucide-react'
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import {
  buildProgram,
  contactPasses,
  correctConfig,
  initialState,
  inputNames,
  outputNames,
  phaseLabel,
  PUMP_DELAY_MS,
  rungPower,
  scan,
  step,
  type Contact,
  type InputName,
  type PlcState,
  type ProgramConfig,
  type Rung,
} from './engine'

const CONTINUOUS_SCAN_MS = 100
/** In step mode every complete scan counts as half a second, so the timer can be watched without hundreds of clicks. */
const STEP_SCAN_MS = 500

const inputLabels: Record<InputName, string> = {
  MARCHA: 'Pulsador de marcha',
  PARO: 'Pulsador de paro',
  PUERTA_OK: 'Puerta cerrada',
}

const variableLabels: Record<string, string> = {
  MOTOR: 'Husillo',
  BOMBA: 'Bomba de taladrina',
  PILOTO: 'Piloto de puerta',
  T1: `Temporizador T1 (${PUMP_DELAY_MS / 1000} s)`,
}

// ---------------------------------------------------------------- ladder drawing

const ROW = 44
const WIDTH = 560

function ContactSymbol({ x, y, contact, on }: { x: number; y: number; contact: Contact; on: boolean }) {
  const color = on ? '#34d399' : '#8592ab'
  return (
    <g>
      <line x1={x - 18} y1={y} x2={x} y2={y} stroke={color} strokeWidth={2} />
      <line x1={x} y1={y - 12} x2={x} y2={y + 12} stroke={color} strokeWidth={2.5} />
      <line x1={x + 14} y1={y - 12} x2={x + 14} y2={y + 12} stroke={color} strokeWidth={2.5} />
      {contact.negated ? <line x1={x - 2} y1={y + 11} x2={x + 16} y2={y - 11} stroke={color} strokeWidth={2} /> : null}
      <line x1={x + 14} y1={y} x2={x + 32} y2={y} stroke={color} strokeWidth={2} />
      <text x={x + 7} y={y - 18} fill={on ? '#a7f3d0' : '#a7b4c9'} fontSize={11} textAnchor="middle">
        {contact.variable}
      </text>
    </g>
  )
}

function RungDrawing({ rung, image, y, active }: { rung: Rung; image: PlcState['image']; y: number; active: boolean }) {
  const power = rungPower(rung, image)
  const wire = (x1: number, y1: number, x2: number, y2: number, on: boolean) => (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? '#34d399' : '#3d4b66'} strokeWidth={2} />
  )
  const branchesOn = rung.branches.map((branch) => branch.every((c) => contactPasses(c, image)))
  const parallelOn = branchesOn.some(Boolean)
  const blockEnd = 150
  const coilX = WIDTH - 70
  const seriesX = (j: number) => blockEnd + 40 + j * 70
  const seriesEnd = rung.series.length > 0 ? seriesX(rung.series.length - 1) + 32 : blockEnd

  return (
    <g>
      {active ? <rect x={4} y={y - 46} width={WIDTH - 8} height={ROW * rung.branches.length + 32} rx={8} fill="rgba(34,211,238,0.08)" stroke="rgba(34,211,238,0.4)" /> : null}
      {rung.branches.map((branch, i) => {
        const by = y + i * ROW
        return (
          <g key={i}>
            {i > 0 ? (
              <>
                {wire(40, y, 40, by, true)}
                {wire(blockEnd, y, blockEnd, by, branchesOn[i])}
              </>
            ) : null}
            {wire(20, by, 40, by, true)}
            {wire(40, by, 72, by, true)}
            {branch.map((contact, j) => (
              <ContactSymbol key={j} x={90 + j * 50} y={by} contact={contact} on={contactPasses(contact, image)} />
            ))}
            {wire(122 + (branch.length - 1) * 50, by, blockEnd, by, branchesOn[i])}
          </g>
        )
      })}
      {rung.series.map((contact, j) => {
        const cx = seriesX(j)
        return (
          <g key={j}>
            {wire(cx - 40, y, cx - 18, y, parallelOn && rung.series.slice(0, j).every((c) => contactPasses(c, image)))}
            <ContactSymbol x={cx} y={y} contact={contact} on={contactPasses(contact, image)} />
          </g>
        )
      })}
      {wire(seriesEnd, y, coilX - 14, y, power)}
      {rung.coil.kind === 'ton' ? (
        <g>
          <rect x={coilX - 14} y={y - 14} width={44} height={28} rx={4} fill={image.T1 ? 'rgba(251,191,36,0.3)' : '#0f1623'} stroke={power ? '#fbbf24' : '#8592ab'} strokeWidth={2} />
          <text x={coilX + 8} y={y + 4} fill="#e7edf7" fontSize={11} textAnchor="middle">
            TON
          </text>
        </g>
      ) : (
        <g>
          <circle cx={coilX + 8} cy={y} r={14} fill={power ? 'rgba(251,191,36,0.3)' : '#0f1623'} stroke={power ? '#fbbf24' : '#8592ab'} strokeWidth={2} />
        </g>
      )}
      <text x={coilX + 8} y={y - 20} fill={power ? '#fde68a' : '#a7b4c9'} fontSize={11} textAnchor="middle">
        {rung.coil.variable}
      </text>
      {wire(coilX + 30, y, WIDTH - 20, y, power)}
      <text x={26} y={y - 34} fill="#6b7a93" fontSize={10}>
        {rung.label}
      </text>
    </g>
  )
}

function Ladder({ program, state, activeRung }: { program: Rung[]; state: PlcState; activeRung: number | null }) {
  const offsets: number[] = []
  let y = 62
  for (const rung of program) {
    offsets.push(y)
    y += rung.branches.length * ROW + 50
  }
  return (
    <svg viewBox={`0 0 ${WIDTH} ${y}`} className="h-auto w-full" role="img" aria-label="Programa ladder">
      <line x1={20} y1={18} x2={20} y2={y - 16} stroke="#e7edf7" strokeWidth={3} />
      <line x1={WIDTH - 20} y1={18} x2={WIDTH - 20} y2={y - 16} stroke="#e7edf7" strokeWidth={3} />
      {program.map((rung, i) => (
        <RungDrawing key={rung.id} rung={rung} image={state.image} y={offsets[i]} active={activeRung === i} />
      ))}
    </svg>
  )
}

// ---------------------------------------------------------------- UI pieces

function Led({ on, tone = 'emerald' }: { on: boolean; tone?: 'emerald' | 'amber' }) {
  return (
    <span
      className={clsx(
        'inline-block size-3 rounded-full border',
        on ? (tone === 'amber' ? 'border-amber-300 bg-amber-300' : 'border-emerald-300 bg-emerald-300') : 'border-mist-700 bg-transparent',
      )}
      aria-label={on ? '1' : '0'}
    />
  )
}

function Toggle({ label, checked, onChange, children }: { label: string; checked: boolean; onChange: (v: boolean) => void; children?: ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-sm text-mist-300">
      <input type="checkbox" className="mt-1 accent-cyan-400" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {label}
        {children ? <span className="block text-xs text-mist-500">{children}</span> : null}
      </span>
    </label>
  )
}

export function PlcLadderSimulator() {
  const [config, setConfig] = useState<ProgramConfig>(correctConfig)
  const program = useMemo(() => buildProgram(config), [config])
  const [state, setState] = useState<PlcState>(initialState)
  const [running, setRunning] = useState(true)
  const [stepped, setStepped] = useState(false)
  const [faultLoaded, setFaultLoaded] = useState(false)
  const [wasRunning, setWasRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setState((s) => scan(s, program, CONTINUOUS_SCAN_MS)), CONTINUOUS_SCAN_MS)
    return () => window.clearInterval(timer)
  }, [running, program])

  // Derived from previous renders (React's pattern instead of an effect): remember the motor ran.
  if (state.outputs.MOTOR && !wasRunning) setWasRunning(true)

  const setInput = (name: InputName, value: boolean) => setState((s) => ({ ...s, inputs: { ...s.inputs, [name]: value } }))

  const doStep = () => {
    const next = step(state, program, STEP_SCAN_MS)
    if (next.phase === 0) setStepped(true)
    setState(next)
  }

  const load = (next: ProgramConfig, fault: boolean) => {
    setConfig(next)
    setState(initialState())
    setFaultLoaded(fault)
    setWasRunning(false)
  }

  const isCorrect = config.holdBranch && config.stopNegated && config.doorInterlock
  const activeRung = !running && state.phase >= 1 && state.phase <= program.length ? state.phase - 1 : null

  const guideSteps: GuideStep[] = [
    { label: 'Arranca el husillo con MARCHA', hint: 'Mantén pulsado el botón verde y mira cómo se ilumina el primer escalón.', done: state.outputs.MOTOR },
    {
      label: 'Suelta MARCHA: el husillo sigue girando',
      hint: 'El contacto MOTOR de la rama inferior mantiene el escalón: es el enclavamiento.',
      done: state.outputs.MOTOR && !state.inputs.MARCHA && config.holdBranch,
    },
    { label: 'Espera a que arranque la bomba', hint: `El TON cuenta ${PUMP_DELAY_MS / 1000} s con el husillo en marcha antes de activar T1.`, done: state.outputs.BOMBA },
    {
      label: 'Abre la puerta con el husillo en marcha',
      hint: 'El contacto PUERTA_OK abre el escalón: el husillo para y se enciende el piloto.',
      done: wasRunning && !state.inputs.PUERTA_OK && !state.outputs.MOTOR,
    },
    {
      label: 'Ejecuta un ciclo de scan paso a paso',
      hint: 'Pausa la ejecución y avanza fase a fase: lectura, cada escalón y escritura.',
      done: stepped,
    },
    {
      label: 'Carga un programa con fallo y repáralo',
      hint: 'Elige un escenario «Fallo…», averigua qué está mal y corrígelo con las casillas del programa.',
      done: faultLoaded && isCorrect && state.outputs.MOTOR,
    },
  ]

  const scenarios: Scenario[] = [
    { label: 'Fallo: se para al soltar', description: 'Falta la rama de enclavamiento', apply: () => load({ ...correctConfig, holdBranch: false }, true) },
    { label: 'Fallo: no arranca', description: 'PARO programado como contacto NA', apply: () => load({ ...correctConfig, stopNegated: false }, true) },
    { label: 'Fallo: arranca con la puerta abierta', description: 'Falta el contacto de la puerta', apply: () => load({ ...correctConfig, doorInterlock: false }, true) },
  ]

  const pushButton = (name: 'MARCHA' | 'PARO', tone: string) => {
    const pressed = state.inputs[name]
    const handlers = running
      ? {
          onPointerDown: () => setInput(name, true),
          onPointerUp: () => setInput(name, false),
          onPointerLeave: () => setInput(name, false),
          onKeyDown: (event: KeyboardEvent) => {
            if (event.key === ' ' || event.key === 'Enter') setInput(name, true)
          },
          onKeyUp: () => setInput(name, false),
        }
      : { onClick: () => setInput(name, !pressed) }
    return (
      <button
        type="button"
        aria-pressed={pressed}
        className={clsx(
          'flex-1 select-none rounded-xl border px-3 py-3 text-sm font-semibold transition',
          tone,
          pressed && 'ring-2 ring-offset-2 ring-offset-ink-900',
        )}
        {...handlers}
      >
        {name === 'MARCHA' ? 'MARCHA' : 'PARO'}
        <span className="block text-[11px] font-normal opacity-80">{pressed ? 'pulsado' : running ? 'mantén pulsado' : 'clic para pulsar'}</span>
      </button>
    )
  }

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={() => load(correctConfig, false)} />
      <div className="grid gap-4 @3xl:grid-cols-[260px_1fr]">
        <div className="space-y-4">
          <div className="panel space-y-3 p-5">
            <p className="eyebrow">Panel de la máquina</p>
            <div className="flex gap-2">
              {pushButton('MARCHA', 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200 ring-emerald-300')}
              {pushButton('PARO', 'border-rose-400/40 bg-rose-400/15 text-rose-200 ring-rose-300')}
            </div>
            <Toggle label="Puerta cerrada" checked={state.inputs.PUERTA_OK} onChange={(value) => setInput('PUERTA_OK', value)}>
              Final de carrera de la puerta (1 = cerrada)
            </Toggle>
          </div>

          <div className="panel space-y-3 p-5">
            <p className="eyebrow">Programa</p>
            <Toggle label="Rama de enclavamiento" checked={config.holdBranch} onChange={(value) => setConfig({ ...config, holdBranch: value })}>
              Contacto MOTOR en paralelo con MARCHA
            </Toggle>
            <Toggle label="PARO como contacto NC" checked={config.stopNegated} onChange={(value) => setConfig({ ...config, stopNegated: value })}>
              Pasa mientras PARO vale 0
            </Toggle>
            <Toggle label="PUERTA_OK en serie" checked={config.doorInterlock} onChange={(value) => setConfig({ ...config, doorInterlock: value })}>
              Sin puerta cerrada no hay giro
            </Toggle>
          </div>

          <div className="panel space-y-3 p-5">
            <p className="eyebrow">Ejecución</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setRunning((value) => !value)}>
                {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {running ? 'Pausar' : 'Continuo'}
              </button>
              {!running ? (
                <>
                  <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={doStep}>
                    <StepForward className="size-3.5" /> Fase
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3 py-1.5 text-xs"
                    onClick={() => {
                      setState((s) => scan(s, program, STEP_SCAN_MS))
                      setStepped(true)
                    }}
                  >
                    <SkipForward className="size-3.5" /> Ciclo
                  </button>
                </>
              ) : null}
            </div>
            <p className="text-xs text-mist-500">
              {running
                ? `Un ciclo cada ${CONTINUOUS_SCAN_MS} ms. Ciclos: ${state.scans}`
                : `Siguiente fase: ${phaseLabel(state.phase, program)}. Cada ciclo cuenta ${STEP_SCAN_MS} ms.`}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="panel p-4">
            <Ladder program={program} state={state} activeRung={activeRung} />
          </div>
          <div className="panel overflow-x-auto p-4">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead className="text-mist-500">
                <tr>
                  <th className="pb-2 font-medium">Variable</th>
                  <th className={clsx('pb-2 font-medium', !running && state.phase === 0 && 'text-cyan-300')}>Campo</th>
                  <th className="pb-2 font-medium">Imagen de proceso</th>
                  <th className={clsx('pb-2 font-medium', !running && state.phase === program.length + 1 && 'text-cyan-300')}>Salida física</th>
                </tr>
              </thead>
              <tbody className="text-mist-300">
                {inputNames.map((name) => (
                  <tr key={name} className="border-t border-white/[0.05]">
                    <td className="py-1.5 font-mono">
                      {name} <span className="font-sans text-mist-500">· {inputLabels[name]}</span>
                    </td>
                    <td><Led on={state.inputs[name]} /></td>
                    <td><Led on={state.image[name]} /></td>
                    <td className="text-mist-700">—</td>
                  </tr>
                ))}
                <tr className="border-t border-white/[0.05]">
                  <td className="py-1.5 font-mono">
                    T1 <span className="font-sans text-mist-500">· {variableLabels.T1}</span>
                  </td>
                  <td className="text-mist-700">—</td>
                  <td>
                    <span className="inline-flex items-center gap-2">
                      <Led on={state.image.T1} tone="amber" />
                      <span className="font-mono text-mist-500">{(state.timerMs / 1000).toFixed(1)} s</span>
                    </span>
                  </td>
                  <td className="text-mist-700">—</td>
                </tr>
                {outputNames.map((name) => (
                  <tr key={name} className="border-t border-white/[0.05]">
                    <td className="py-1.5 font-mono">
                      {name} <span className="font-sans text-mist-500">· {variableLabels[name]}</span>
                    </td>
                    <td className="text-mist-700">—</td>
                    <td><Led on={state.image[name]} tone="amber" /></td>
                    <td><Led on={state.outputs[name]} tone="amber" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
