export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex justify-between text-xs text-mist-300">
        {label}
        <span className="font-mono text-mist-100">{value}</span>
      </span>
      <input
        type="range"
        className="w-full accent-cyan-400"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}
