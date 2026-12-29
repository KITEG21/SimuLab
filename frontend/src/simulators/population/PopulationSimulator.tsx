import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import { useMemo, useState } from 'react'
import { Slider } from '../shared/Slider'
import { axisStyle, gridStroke, legendStyle, tooltipStyle } from '../shared/chartStyle'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface Params {
  r: number
  k: number
  n0: number
  steps: number
}

/** Discrete logistic model: N(t+1) = N(t) + r·N(t)·(1 − N(t)/K), next to unbounded exponential growth. */
function simulate({ r, k, n0, steps }: Params) {
  const rows: { t: number; logistic: number; exponential: number }[] = []
  let logistic = n0
  let exponential = n0
  for (let t = 0; t <= steps; t++) {
    rows.push({ t, logistic: Math.round(logistic), exponential: Math.round(Math.min(exponential, k * 3)) })
    logistic = Math.max(0, logistic + r * logistic * (1 - logistic / k))
    exponential = exponential * (1 + r)
  }
  return rows
}

export function PopulationSimulator() {
  const [r, setR] = useState(0.4)
  const [k, setK] = useState(1000)
  const [n0, setN0] = useState(20)
  const [steps, setSteps] = useState(40)

  const data = useMemo(() => simulate({ r, k, n0, steps }), [r, k, n0, steps])
  const final = data[data.length - 1]

  const reset = () => {
    setR(0.4)
    setK(1000)
    setN0(20)
    setSteps(40)
  }
  const preset = (values: { r: number; k: number; n0: number; steps: number }) => {
    setR(values.r)
    setK(values.k)
    setN0(values.n0)
    setSteps(values.steps)
  }
  const guideSteps: GuideStep[] = [
    {
      label: 'Change the carrying capacity K',
      hint: 'The green curve levels off right at K: check it against the final population value.',
      done: k !== 1000,
    },
    {
      label: 'Start with a single individual (N₀ = 1)',
      hint: 'Count how many generations the population takes to take off.',
      done: n0 === 1,
    },
    {
      label: 'Raise the rate r above 1',
      hint: 'The discrete model starts to oscillate around K.',
      done: r > 1,
    },
    {
      label: 'Compare the two curves over 100 generations',
      hint: 'The exponential one (yellow) shoots up; the logistic one (green) slows down.',
      done: steps === 100,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'Bacteria on a plate', description: 'Fast growth with abundant resources', apply: () => preset({ r: 0.8, k: 2000, n0: 5, steps: 30 }) },
    { label: 'Oscillations', description: 'High r: the population overshoots K and corrects', apply: () => preset({ r: 1.3, k: 1000, n0: 50, steps: 60 }) },
    { label: 'Slow start', description: 'A single individual and a low rate', apply: () => preset({ r: 0.15, k: 1000, n0: 1, steps: 100 }) },
    { label: '2-cycle', description: 'r = 2.3: the population alternates between two values', apply: () => preset({ r: 2.3, k: 1000, n0: 50, steps: 60 }) },
    { label: 'Chaos', description: 'r = 2.8: no apparent pattern; change N₀ by 1 and compare', apply: () => preset({ r: 2.8, k: 1000, n0: 50, steps: 80 }) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-[280px_1fr]">
        <div className="panel space-y-4 p-5">
          <Slider label="Growth rate (r)" value={r} min={0.05} max={3} step={0.05} onChange={setR} />
          <Slider label="Carrying capacity (K)" value={k} min={100} max={5000} step={100} onChange={setK} />
          <Slider label="Initial population (N₀)" value={n0} min={1} max={500} step={1} onChange={setN0} />
          <Slider label="Generations" value={steps} min={10} max={100} step={5} onChange={setSteps} />
          {r > 1 ? (
            <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-200">
              With r &gt; 1 the discrete model can oscillate around K. Check it on the chart.
            </p>
          ) : null}
        </div>
        <div className="panel p-5">
          <p className="mb-3 text-sm text-mist-300">
            Final population: <span className="font-mono text-mist-50">{final.logistic}</span> of {k} possible individuals
          </p>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis dataKey="t" tick={axisStyle} tickLine={false} axisLine={false} />
              <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={52} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
              <Line type="monotone" dataKey="logistic" name="Logistic" stroke="#34d399" strokeWidth={2.5} dot={false} />
              <Line
                type="monotone"
                dataKey="exponential"
                name="Exponential"
                stroke="#fbbf24"
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
