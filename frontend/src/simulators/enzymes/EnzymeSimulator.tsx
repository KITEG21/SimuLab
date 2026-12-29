import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import { useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Slider } from '../shared/Slider'
import { axisStyle, gridStroke, legendStyle, tooltipStyle } from '../shared/chartStyle'

type Inhibition = 'none' | 'competitive' | 'noncompetitive'

const inhibitionLabels: Record<Inhibition, string> = {
  none: 'No inhibitor',
  competitive: 'Competitive',
  noncompetitive: 'Non-competitive',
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
        Inhibited: Number(rate(s, inhibited.vmax, inhibited.km).toFixed(2)),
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
      label: 'With no inhibitor, set the substrate equal to Km',
      hint: `Choose “No inhibitor” and move [S] to ${km} µM: the rate should be half of Vmax.`,
      done: type === 'none' && substrate === km,
    },
    {
      label: 'With a competitive inhibitor, raise [S] to 400 µM',
      hint: 'The red curve almost catches the cyan one: excess substrate outcompetes the inhibitor.',
      done: type === 'competitive' && inhibitor > 0 && substrate >= 400,
    },
    {
      label: 'Try the non-competitive inhibitor',
      hint: 'Now the apparent Vmax drops and does not recover with more substrate.',
      done: type === 'noncompetitive' && inhibitor > 0,
    },
    {
      label: 'Change the affinity of the enzyme (Km)',
      hint: 'A low Km makes the curve saturate sooner.',
      done: km !== 20,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'Measure Km', description: 'No inhibitor and [S] = Km', apply: () => preset({ type: 'none', substrate: 20 }) },
    { label: 'Competitive', description: 'Apparent Km ×3', apply: () => preset({ type: 'competitive', inhibitor: 20, substrate: 30 }) },
    { label: 'Non-competitive', description: 'Apparent Vmax ÷3', apply: () => preset({ type: 'noncompetitive', inhibitor: 20, substrate: 200 }) },
    { label: 'High affinity', description: 'Km = 5 µM: saturates right away', apply: () => preset({ type: 'none', km: 5, substrate: 5 }) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-[280px_1fr]">
        <div className="panel space-y-4 p-5">
          <Slider label="Vmax (µmol/min)" value={vmax} min={20} max={200} step={5} onChange={setVmax} />
          <Slider label="Km (µM)" value={km} min={2} max={100} step={1} onChange={setKm} />
          <Slider label="Substrate [S] (µM)" value={substrate} min={0} max={400} step={5} onChange={setSubstrate} />
          <label className="block text-xs text-mist-300">
            Inhibitor type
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
              <Slider label="Inhibitor [I] (µM)" value={inhibitor} min={0} max={100} step={5} onChange={setInhibitor} />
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
                  <Line type="monotone" dataKey="Inhibited" stroke="#f43f5e" strokeWidth={2} dot={false} />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-mist-500">Rate at [S] = {substrate} µM</p>
              <p className="font-mono text-xl text-mist-50">{vControl.toFixed(1)}</p>
              {type !== 'none' ? (
                <p className="text-xs text-rose-300">
                  With inhibitor: {vInhibited.toFixed(1)} ({vControl > 0 ? ((1 - vInhibited / vControl) * 100).toFixed(0) : 0}% lower)
                </p>
              ) : null}
            </div>
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-mist-500">Apparent Km</p>
              <p className="font-mono text-xl text-mist-50">{inhibited.km.toFixed(1)} µM</p>
              <p className="text-xs text-mist-500">No inhibitor: {km}</p>
            </div>
            <div className="panel p-4">
              <p className="text-xs uppercase tracking-wider text-mist-500">Apparent Vmax</p>
              <p className="font-mono text-xl text-mist-50">{inhibited.vmax.toFixed(1)}</p>
              <p className="text-xs text-mist-500">No inhibitor: {vmax}</p>
            </div>
          </div>
          <p className="text-xs text-mist-500">
            A competitive inhibitor raises the apparent Km (more substrate overcomes it); a non-competitive one lowers the
            apparent Vmax without changing Km.
          </p>
        </div>
      </div>
    </div>
  )
}
