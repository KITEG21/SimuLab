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
  const rows: { t: number; logistica: number; exponencial: number }[] = []
  let logistic = n0
  let exponential = n0
  for (let t = 0; t <= steps; t++) {
    rows.push({ t, logistica: Math.round(logistic), exponencial: Math.round(Math.min(exponential, k * 3)) })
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
      label: 'Cambia la capacidad de carga K',
      hint: 'La curva verde se estabiliza justo en K: compruébalo con el valor de población final.',
      done: k !== 1000,
    },
    {
      label: 'Empieza con un solo individuo (N₀ = 1)',
      hint: 'Cuenta cuántas generaciones tarda la población en despegar.',
      done: n0 === 1,
    },
    {
      label: 'Sube la tasa r por encima de 1',
      hint: 'El modelo discreto empieza a oscilar alrededor de K.',
      done: r > 1,
    },
    {
      label: 'Compara las dos curvas durante 100 generaciones',
      hint: 'La exponencial (amarilla) se dispara; la logística (verde) se frena.',
      done: steps === 100,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'Bacterias en placa', description: 'Crecimiento rápido con recursos abundantes', apply: () => preset({ r: 0.8, k: 2000, n0: 5, steps: 30 }) },
    { label: 'Oscilaciones', description: 'r alto: la población sobrepasa K y corrige', apply: () => preset({ r: 1.3, k: 1000, n0: 50, steps: 60 }) },
    { label: 'Arranque lento', description: 'Un solo individuo y tasa baja', apply: () => preset({ r: 0.15, k: 1000, n0: 1, steps: 100 }) },
    { label: 'Ciclo de 2', description: 'r = 2,3: la población alterna entre dos valores', apply: () => preset({ r: 2.3, k: 1000, n0: 50, steps: 60 }) },
    { label: 'Caos', description: 'r = 2,8: sin patrón aparente; cambia N₀ en 1 y compara', apply: () => preset({ r: 2.8, k: 1000, n0: 50, steps: 80 }) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="grid gap-4 @3xl:grid-cols-[280px_1fr]">
        <div className="panel space-y-4 p-5">
          <Slider label="Tasa de crecimiento (r)" value={r} min={0.05} max={3} step={0.05} onChange={setR} />
          <Slider label="Capacidad de carga (K)" value={k} min={100} max={5000} step={100} onChange={setK} />
          <Slider label="Población inicial (N₀)" value={n0} min={1} max={500} step={1} onChange={setN0} />
          <Slider label="Generaciones" value={steps} min={10} max={100} step={5} onChange={setSteps} />
          {r > 1 ? (
            <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-200">
              Con r &gt; 1 el modelo discreto puede oscilar alrededor de K. Compruébalo en la gráfica.
            </p>
          ) : null}
        </div>
        <div className="panel p-5">
          <p className="mb-3 text-sm text-mist-300">
            Población final: <span className="font-mono text-mist-50">{final.logistica}</span> de {k} individuos posibles
          </p>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis dataKey="t" tick={axisStyle} tickLine={false} axisLine={false} />
              <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={52} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
              <Line type="monotone" dataKey="logistica" name="Logístico" stroke="#34d399" strokeWidth={2.5} dot={false} />
              <Line
                type="monotone"
                dataKey="exponencial"
                name="Exponencial"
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
