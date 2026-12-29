import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import { useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Slider } from '../shared/Slider'
import { axisStyle, gridStroke, legendStyle, tooltipStyle } from '../shared/chartStyle'

interface Params {
  alpha: number
  beta: number
  delta: number
  gamma: number
  prey0: number
  predators0: number
  days: number
}

/**
 * Lotka–Volterra: dx/dt = αx − βxy, dy/dt = δxy − γy, integrated with 4th-order Runge–Kutta
 * (plain Euler spirals outwards and would show a fake instability).
 */
function simulate({ alpha, beta, delta, gamma, prey0, predators0, days }: Params) {
  const f = (x: number, y: number): [number, number] => [alpha * x - beta * x * y, delta * x * y - gamma * y]
  const dt = 0.05
  const every = Math.round(1 / dt / 2)
  const rows: { t: number; presas: number; depredadores: number }[] = []
  let x = prey0
  let y = predators0
  const steps = Math.round(days / dt)
  for (let i = 0; i <= steps; i++) {
    if (i % every === 0) rows.push({ t: Number((i * dt).toFixed(2)), presas: Number(x.toFixed(2)), depredadores: Number(y.toFixed(2)) })
    const [k1x, k1y] = f(x, y)
    const [k2x, k2y] = f(x + (dt / 2) * k1x, y + (dt / 2) * k1y)
    const [k3x, k3y] = f(x + (dt / 2) * k2x, y + (dt / 2) * k2y)
    const [k4x, k4y] = f(x + dt * k3x, y + dt * k3y)
    x = Math.max(0, x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x))
    y = Math.max(0, y + (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y))
  }
  return rows
}

export function PredatorPreySimulator() {
  const [alpha, setAlpha] = useState(1.0)
  const [beta, setBeta] = useState(0.1)
  const [delta, setDelta] = useState(0.075)
  const [gamma, setGamma] = useState(1.5)
  const [prey0, setPrey0] = useState(10)
  const [predators0, setPredators0] = useState(5)
  const [days, setDays] = useState(60)

  const data = useMemo(
    () => simulate({ alpha, beta, delta, gamma, prey0, predators0, days }),
    [alpha, beta, delta, gamma, prey0, predators0, days],
  )
  const preyEquilibrium = gamma / delta
  const predatorEquilibrium = alpha / beta

  const preset = (values: Partial<Record<'alpha' | 'beta' | 'delta' | 'gamma' | 'prey0' | 'predators0' | 'days', number>>) => {
    setAlpha(values.alpha ?? 1)
    setBeta(values.beta ?? 0.1)
    setDelta(values.delta ?? 0.075)
    setGamma(values.gamma ?? 1.5)
    setPrey0(values.prey0 ?? 10)
    setPredators0(values.predators0 ?? 5)
    setDays(values.days ?? 60)
  }
  const reset = () => preset({})
  const atEquilibrium =
    Math.abs(prey0 - preyEquilibrium) < 1 && Math.abs(predators0 - predatorEquilibrium) < 1
  const guideSteps: GuideStep[] = [
    {
      label: 'Observa qué pico llega antes',
      hint: 'Alarga la duración a 100 días o más: el pico rojo (depredadores) siempre va detrás del verde.',
      done: days >= 100,
    },
    {
      label: 'Empieza justo en el equilibrio',
      hint: `Pon ${preyEquilibrium.toFixed(0)} presas y ${predatorEquilibrium.toFixed(0)} depredadores: las curvas se vuelven planas.`,
      done: atEquilibrium,
    },
    {
      label: 'Aumenta la mortalidad de los depredadores (γ)',
      hint: 'Mira cómo cambia el número de presas en el equilibrio.',
      done: gamma > 1.5,
    },
    {
      label: 'Haz los depredadores más voraces (β ≥ 0,2)',
      hint: 'Más depredación: ¿suben o bajan las presas en el equilibrio?',
      done: beta >= 0.2,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'Clásico', description: 'Parámetros de referencia', apply: () => preset({ days: 100 }) },
    { label: 'En equilibrio', description: 'Ambas poblaciones constantes', apply: () => preset({ prey0: 20, predators0: 10 }) },
    { label: 'Depredadores voraces', description: 'β alto: ciclos más bruscos', apply: () => preset({ beta: 0.25, days: 100 }) },
    { label: 'Presas escasas', description: 'Arranque con pocas presas: picos extremos', apply: () => preset({ prey0: 2, days: 100 }) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="grid gap-4 @3xl:grid-cols-[280px_1fr]">
        <div className="panel space-y-4 p-5">
          <Slider label="Natalidad de presas (α)" value={alpha} min={0.2} max={2} step={0.05} onChange={setAlpha} />
          <Slider label="Depredación (β)" value={beta} min={0.02} max={0.3} step={0.01} onChange={setBeta} />
          <Slider label="Conversión en crías (δ)" value={delta} min={0.02} max={0.3} step={0.005} onChange={setDelta} />
          <Slider label="Mortalidad depredadores (γ)" value={gamma} min={0.2} max={3} step={0.05} onChange={setGamma} />
          <Slider label="Presas iniciales" value={prey0} min={1} max={60} step={1} onChange={setPrey0} />
          <Slider label="Depredadores iniciales" value={predators0} min={1} max={40} step={1} onChange={setPredators0} />
          <Slider label="Duración (días)" value={days} min={20} max={150} step={10} onChange={setDays} />
          <p className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs text-mist-300">
            Equilibrio: <span className="font-mono text-mist-50">{preyEquilibrium.toFixed(1)}</span> presas y{' '}
            <span className="font-mono text-mist-50">{predatorEquilibrium.toFixed(1)}</span> depredadores. Si empiezas ahí,
            las poblaciones no se mueven.
          </p>
        </div>

        <div className="space-y-4">
          <div className="panel p-5">
            <h3 className="mb-2 text-sm font-semibold text-mist-100">Poblaciones en el tiempo</h3>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="t" tick={axisStyle} tickLine={false} axisLine={false} type="number" domain={[0, days]} />
                <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Line type="monotone" dataKey="presas" name="Presas" stroke="#34d399" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="depredadores" name="Depredadores" stroke="#f43f5e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="panel p-5">
            <h3 className="mb-2 text-sm font-semibold text-mist-100">Diagrama de fases (presas vs depredadores)</h3>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} />
                <XAxis dataKey="presas" type="number" tick={axisStyle} tickLine={false} axisLine={false} name="Presas" />
                <YAxis dataKey="depredadores" type="number" tick={axisStyle} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="depredadores" name="Depredadores" stroke="#a78bfa" strokeWidth={1.8} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs text-mist-500">
              Una órbita cerrada indica ciclos que se repiten: más presas alimentan a más depredadores, que reducen las presas.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
