import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import { useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Slider } from '../shared/Slider'
import { axisStyle, gridStroke, legendStyle, tooltipStyle } from '../shared/chartStyle'

type Inhibition = 'none' | 'competitive' | 'noncompetitive'

const inhibitionLabels: Record<Inhibition, string> = {
  none: 'Sin inhibidor',
  competitive: 'Competitiva',
  noncompetitive: 'No competitiva',
}

/** Michaelis–Menten: v = Vmax·[S] / (Km + [S]). Inhibitors change the apparent Km or Vmax. */
function apparentParameters(vmax: number, km: number, inhibitor: number, ki: number, type: Inhibition) {
  const factor = 1 + inhibitor / ki
  if (type === 'competitive') return { vmax, km: km * factor }
  if (type === 'noncompetitive') return { vmax: vmax / factor, km }
  return { vmax, km }
}

const rate = (s: number, vmax: number, km: number) => (vmax * s) / (km + s)

export function EnzymeSimulator() {
  const [vmax, setVmax] = useState(100)
  const [km, setKm] = useState(20)
  const [type, setType] = useState<Inhibition>('competitive')
  const [inhibitor, setInhibitor] = useState(20)
  const [ki, setKi] = useState(10)
  const [substrate, setSubstrate] = useState(30)

  const inhibited = apparentParameters(vmax, km, inhibitor, ki, type)

  const data = useMemo(() => {
    const maxS = Math.max(200, km * 8)
    return Array.from({ length: 81 }, (_, i) => {
      const s = (i / 80) * maxS
      return {
        s: Number(s.toFixed(1)),
        Control: Number(rate(s, vmax, km).toFixed(2)),
        Inhibida: Number(rate(s, inhibited.vmax, inhibited.km).toFixed(2)),
      }
    })
  }, [vmax, km, inhibited.vmax, inhibited.km])

  const vControl = rate(substrate, vmax, km)
  const vInhibited = rate(substrate, inhibited.vmax, inhibited.km)

  const preset = (values: { vmax?: number; km?: number; type?: Inhibition; inhibitor?: number; ki?: number; substrate?: number }) => {
    setVmax(values.vmax ?? 100)
    setKm(values.km ?? 20)
    setType(values.type ?? 'competitive')
    setInhibitor(values.inhibitor ?? 20)
    setKi(values.ki ?? 10)
    setSubstrate(values.substrate ?? 30)
  }
  const reset = () => preset({})
  const guideSteps: GuideStep[] = [
    {
      label: 'Sin inhibidor, pon el sustrato igual a Km',
      hint: `Elige «Sin inhibidor» y mueve [S] hasta ${km} µM: la velocidad debe ser la mitad de Vmax.`,
      done: type === 'none' && substrate === km,
    },
    {
      label: 'Con inhibidor competitivo, sube [S] a 400 µM',
      hint: 'La curva roja casi alcanza a la cian: el exceso de sustrato vence al inhibidor.',
      done: type === 'competitive' && inhibitor > 0 && substrate >= 400,
    },
    {
      label: 'Prueba el inhibidor no competitivo',
      hint: 'Ahora la Vmax aparente baja y no se recupera con más sustrato.',
      done: type === 'noncompetitive' && inhibitor > 0,
    },
    {
      label: 'Cambia la afinidad de la enzima (Km)',
      hint: 'Un Km bajo hace que la curva sature antes.',
      done: km !== 20,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'Medir Km', description: 'Sin inhibidor y [S] = Km', apply: () => preset({ type: 'none', substrate: 20 }) },
    { label: 'Competitiva', description: 'Km aparente ×3', apply: () => preset({ type: 'competitive', inhibitor: 20, substrate: 30 }) },
    { label: 'No competitiva', description: 'Vmax aparente ÷3', apply: () => preset({ type: 'noncompetitive', inhibitor: 20, substrate: 200 }) },
    { label: 'Alta afinidad', description: 'Km = 5 µM: satura enseguida', apply: () => preset({ type: 'none', km: 5, substrate: 5 }) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="grid gap-4 @3xl:grid-cols-[280px_1fr]">
        <div className="panel space-y-4 p-5">
          <Slider label="Vmax (µmol/min)" value={vmax} min={20} max={200} step={5} onChange={setVmax} />
          <Slider label="Km (µM)" value={km} min={2} max={100} step={1} onChange={setKm} />
          <Slider label="Sustrato [S] (µM)" value={substrate} min={0} max={400} step={5} onChange={setSubstrate} />
          <label className="block text-xs text-mist-300">
            Tipo de inhibidor
            <select
              className="mt-1 block w-full rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-mist-100"
              value={type}
              onChange={(event) => setType(event.target.value as Inhibition)}
            >
              {(Object.keys(inhibitionLabels) as Inhibition[]).map((key) => (
                <option key={key} value={key}>
                  {inhibitionLabels[key]}
                </option>
              ))}
            </select>
          </label>
          {type !== 'none' ? (
            <>
              <Slider label="Inhibidor [I] (µM)" value={inhibitor} min={0} max={100} step={5} onChange={setInhibitor} />
              <Slider label="Ki (µM)" value={ki} min={1} max={50} step={1} onChange={setKi} />
            </>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="panel p-5">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="s" type="number" tick={axisStyle} tickLine={false} axisLine={false} unit=" µM" />
                <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <ReferenceLine x={substrate} stroke="rgba(255,255,255,0.25)" strokeDasharray="4 4" />
                <ReferenceLine y={vmax} stroke="rgba(34,211,238,0.3)" strokeDasharray="2 4" />
                <Line type="monotone" dataKey="Control" stroke="#22d3ee" strokeWidth={2.5} dot={false} />
                {type !== 'none' ? (
                  <Line type="monotone" dataKey="Inhibida" stroke="#f43f5e" strokeWidth={2} dot={false} />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="grid gap-3 @xl:grid-cols-3">
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-mist-500">Velocidad a [S] = {substrate} µM</p>
              <p className="font-mono text-xl text-mist-50">{vControl.toFixed(1)}</p>
              {type !== 'none' ? (
                <p className="text-xs text-rose-300">
                  Con inhibidor: {vInhibited.toFixed(1)} ({vControl > 0 ? ((1 - vInhibited / vControl) * 100).toFixed(0) : 0}% menos)
                </p>
              ) : null}
            </div>
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-mist-500">Km aparente</p>
              <p className="font-mono text-xl text-mist-50">{inhibited.km.toFixed(1)} µM</p>
              <p className="text-xs text-mist-500">Sin inhibidor: {km}</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-mist-500">Vmax aparente</p>
              <p className="font-mono text-xl text-mist-50">{inhibited.vmax.toFixed(1)}</p>
              <p className="text-xs text-mist-500">Sin inhibidor: {vmax}</p>
            </div>
          </div>
          <p className="text-xs text-mist-500">
            Un inhibidor competitivo aumenta el Km aparente (se vence con más sustrato); uno no competitivo reduce la Vmax
            aparente sin cambiar el Km.
          </p>
        </div>
      </div>
    </div>
  )
}
