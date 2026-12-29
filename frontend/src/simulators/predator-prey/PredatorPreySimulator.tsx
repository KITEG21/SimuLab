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
  const rows: { t: number; prey: number; predators: number }[] = []
  let x = prey0
  let y = predators0
  const steps = Math.round(days / dt)
  for (let i = 0; i <= steps; i++) {
    if (i % every === 0) rows.push({ t: Number((i * dt).toFixed(2)), prey: Number(x.toFixed(2)), predators: Number(y.toFixed(2)) })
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
      label: 'See which peak comes first',
      hint: 'Extend the duration to 100 days or more: the red peak (predators) always trails the green one.',
      done: days >= 100,
    },
    {
      label: 'Start right at the equilibrium',
      hint: `Set ${preyEquilibrium.toFixed(0)} prey and ${predatorEquilibrium.toFixed(0)} predators: the curves go flat.`,
      done: atEquilibrium,
    },
    {
      label: 'Increase the predator death rate (γ)',
      hint: 'Watch how the number of prey at equilibrium changes.',
      done: gamma > 1.5,
    },
    {
      label: 'Make the predators more voracious (β ≥ 0.2)',
      hint: 'More predation: does prey at equilibrium go up or down?',
      done: beta >= 0.2,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'Classic', description: 'Reference parameters', apply: () => preset({ days: 100 }) },
    { label: 'At equilibrium', description: 'Both populations constant', apply: () => preset({ prey0: 20, predators0: 10 }) },
    { label: 'Voracious predators', description: 'High β: sharper cycles', apply: () => preset({ beta: 0.25, days: 100 }) },
    { label: 'Scarce prey', description: 'Start with few prey: extreme peaks', apply: () => preset({ prey0: 2, days: 100 }) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-[280px_1fr]">
        <div className="panel space-y-4 p-5">
          <Slider label="Prey birth rate (α)" value={alpha} min={0.2} max={2} step={0.05} onChange={setAlpha} />
          <Slider label="Predation (β)" value={beta} min={0.02} max={0.3} step={0.01} onChange={setBeta} />
          <Slider label="Conversion into offspring (δ)" value={delta} min={0.02} max={0.3} step={0.005} onChange={setDelta} />
          <Slider label="Predator death rate (γ)" value={gamma} min={0.2} max={3} step={0.05} onChange={setGamma} />
          <Slider label="Initial prey" value={prey0} min={1} max={60} step={1} onChange={setPrey0} />
          <Slider label="Initial predators" value={predators0} min={1} max={40} step={1} onChange={setPredators0} />
          <Slider label="Duration (days)" value={days} min={20} max={150} step={10} onChange={setDays} />
          <p className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs text-mist-300">
            Equilibrium: <span className="font-mono text-mist-50">{preyEquilibrium.toFixed(1)}</span> prey and{' '}
            <span className="font-mono text-mist-50">{predatorEquilibrium.toFixed(1)}</span> predators. If you start there,
            the populations do not move.
          </p>
        </div>

        <div className="space-y-4">
          <div className="panel p-5">
            <h3 className="mb-2 text-sm font-semibold text-mist-100">Populations over time</h3>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="t" tick={axisStyle} tickLine={false} axisLine={false} type="number" domain={[0, days]} />
                <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Line type="monotone" dataKey="prey" name="Prey" stroke="#34d399" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="predators" name="Predators" stroke="#f43f5e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="panel p-5">
            <h3 className="mb-2 text-sm font-semibold text-mist-100">Phase diagram (prey vs predators)</h3>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} />
                <XAxis dataKey="prey" type="number" tick={axisStyle} tickLine={false} axisLine={false} name="Prey" />
                <YAxis dataKey="predators" type="number" tick={axisStyle} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="predators" name="Predators" stroke="#a78bfa" strokeWidth={1.8} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs text-mist-500">
              A closed orbit means repeating cycles: more prey feed more predators, which then reduce the prey.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
