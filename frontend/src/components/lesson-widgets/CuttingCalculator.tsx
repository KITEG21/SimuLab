import { useState } from 'react'

type Operation = 'milling' | 'turning' | 'drilling'

type ToolMaterial = 'carbide' | 'hss'

interface MaterialPreset {
  name: string
  /** Vc in m/min, fz in mm/tooth (Ø10 end mill), f in mm/rev (turning and drilling). */
  values: Record<ToolMaterial, { vc: number; fz: number; f: number }>
}

/**
 * Mid-range starting values for each workpiece / tool material pair. Illustrative only: catalogue ranges are wide
 * and depend on grade, coating, coolant and rigidity.
 */
const materials: MaterialPreset[] = [
  { name: 'Aluminio', values: { carbide: { vc: 400, fz: 0.08, f: 0.2 }, hss: { vc: 120, fz: 0.05, f: 0.1 } } },
  { name: 'Acero al carbono', values: { carbide: { vc: 180, fz: 0.05, f: 0.25 }, hss: { vc: 25, fz: 0.03, f: 0.1 } } },
  { name: 'Acero inoxidable', values: { carbide: { vc: 110, fz: 0.04, f: 0.2 }, hss: { vc: 15, fz: 0.02, f: 0.08 } } },
  { name: 'Titanio', values: { carbide: { vc: 50, fz: 0.035, f: 0.15 }, hss: { vc: 10, fz: 0.02, f: 0.06 } } },
]

const toolMaterials: { id: ToolMaterial; label: string }[] = [
  { id: 'carbide', label: 'Metal duro' },
  { id: 'hss', label: 'HSS' },
]

const operations: { id: Operation; label: string }[] = [
  { id: 'milling', label: 'Fresado' },
  { id: 'turning', label: 'Torneado' },
  { id: 'drilling', label: 'Taladrado' },
]

function NumberField({
  label,
  unit,
  value,
  step = 1,
  onChange,
}: {
  label: string
  unit: string
  value: number
  step?: number
  onChange: (value: number) => void
}) {
  return (
    <label className="block text-xs text-mist-300">
      {label} <span className="text-mist-500">({unit})</span>
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 block w-full rounded-lg border border-white/10 bg-ink-950 px-2 py-1.5 font-mono text-mist-100"
      />
    </label>
  )
}

export function CuttingCalculator() {
  const [operation, setOperation] = useState<Operation>('milling')
  const [toolMaterial, setToolMaterial] = useState<ToolMaterial>('carbide')
  const [preset, setPreset] = useState<string | null>(null)
  const [vc, setVc] = useState(120)
  const [diameter, setDiameter] = useState(10)
  const [teeth, setTeeth] = useState(4)
  const [feedPerTooth, setFeedPerTooth] = useState(0.05)
  const [feedPerRev, setFeedPerRev] = useState(0.15)
  const [ap, setAp] = useState(2)
  const [ae, setAe] = useState(5)
  const [maxRpm, setMaxRpm] = useState(8000)

  const rpm = diameter > 0 ? (1000 * vc) / (Math.PI * diameter) : 0
  const limited = Math.min(rpm, maxRpm)
  const feed = operation === 'milling' ? limited * feedPerTooth * teeth : limited * feedPerRev
  const effectiveVc = (Math.PI * diameter * limited) / 1000
  // Milling: ap·ae·F/1000. Turning: Vc·f·ap (both in cm³/min).
  const mrr = operation === 'milling' ? (ap * ae * feed) / 1000 : operation === 'turning' ? effectiveVc * feedPerRev * ap : 0

  function applyPreset(next: MaterialPreset, tool: ToolMaterial = toolMaterial) {
    const values = next.values[tool]
    setPreset(next.name)
    setVc(values.vc)
    setFeedPerTooth(values.fz)
    setFeedPerRev(values.f)
  }

  function selectTool(tool: ToolMaterial) {
    setToolMaterial(tool)
    const current = materials.find((item) => item.name === preset)
    if (current) applyPreset(current, tool)
  }

  return (
    <div className="not-prose my-6 space-y-4 rounded-2xl border border-glow/15 bg-ink-900/70 p-4">
      <p className="eyebrow">Calculadora de parámetros de corte</p>
      <div className="flex flex-wrap gap-2">
        {operations.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOperation(item.id)}
            className={operation === item.id ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-mist-500">Herramienta:</span>
        {toolMaterials.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectTool(item.id)}
            className={toolMaterial === item.id ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
          >
            {item.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-white/10" />
        <span className="text-xs text-mist-500">Pieza:</span>
        {materials.map((item) => (
          <button
            key={item.name}
            type="button"
            className={preset === item.name ? 'btn-secondary text-xs text-glow-soft' : 'btn-ghost text-xs'}
            onClick={() => applyPreset(item)}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <NumberField label="Vc" unit="m/min" value={vc} onChange={setVc} />
        <NumberField
          label={operation === 'turning' ? 'Diámetro de la pieza D' : operation === 'drilling' ? 'Diámetro de la broca D' : 'Diámetro de la fresa D'}
          unit="mm"
          value={diameter}
          step={0.5}
          onChange={setDiameter}
        />
        <NumberField label="rpm máx. máquina" unit="rpm" value={maxRpm} step={500} onChange={setMaxRpm} />
        {operation === 'milling' ? (
          <>
            <NumberField label="Dientes z" unit="nº" value={teeth} onChange={setTeeth} />
            <NumberField label="fz" unit="mm/z" value={feedPerTooth} step={0.01} onChange={setFeedPerTooth} />
            <NumberField label="ap" unit="mm" value={ap} step={0.5} onChange={setAp} />
            <NumberField label="ae" unit="mm" value={ae} step={0.5} onChange={setAe} />
          </>
        ) : (
          <NumberField label="Avance f" unit="mm/rev" value={feedPerRev} step={0.01} onChange={setFeedPerRev} />
        )}
        {operation === 'turning' ? <NumberField label="ap" unit="mm" value={ap} step={0.5} onChange={setAp} /> : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <p className="text-xs uppercase tracking-wider text-mist-500">Velocidad del husillo</p>
          <p className="font-mono text-xl text-mist-50">{Math.round(limited)} rpm</p>
          {rpm > maxRpm ? (
            <p className="mt-1 text-xs text-amber-300">
              Limitada por la máquina (ideal {Math.round(rpm)} rpm): la Vc real baja a {effectiveVc.toFixed(0)} m/min.
            </p>
          ) : null}
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <p className="text-xs uppercase tracking-wider text-mist-500">Avance de mesa F</p>
          <p className="font-mono text-xl text-mist-50">{Math.round(feed)} mm/min</p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <p className="text-xs uppercase tracking-wider text-mist-500">Arranque de material</p>
          <p className="font-mono text-xl text-mist-50">
            {operation === 'drilling' ? '—' : `${mrr.toFixed(1)} cm³/min`}
          </p>
        </div>
      </div>
      <p className="text-xs text-mist-500">
        n = 1000·Vc / (π·D) · {operation === 'milling' ? 'F = n·fz·z' : 'F = n·f'}. Los presets son valores intermedios
        orientativos para cada pareja pieza/herramienta: consulta siempre el catálogo del fabricante. Observa la diferencia
        de Vc entre HSS y metal duro.
      </p>
    </div>
  )
}
