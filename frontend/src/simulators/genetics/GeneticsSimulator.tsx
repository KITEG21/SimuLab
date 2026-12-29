import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisStyle, gridStroke, legendStyle, tooltipStyle } from '../shared/chartStyle'
import { genes, phenotype, punnett, sampleOffspring, type Genotype } from './engine'

const options = (letter: string) => [`${letter}${letter}`, `${letter}${letter.toLowerCase()}`, `${letter.toLowerCase()}${letter.toLowerCase()}`]

function GenotypePicker({
  label,
  value,
  genesInUse,
  onChange,
}: {
  label: string
  value: Genotype
  genesInUse: number
  onChange: (value: Genotype) => void
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-mist-100">{label}</p>
      {genes.slice(0, genesInUse).map((gene, i) => (
        <label key={gene.letter} className="flex items-center justify-between gap-2 text-xs text-mist-300">
          <span>
            Gen {gene.letter} <span className="text-mist-500">({gene.dominant} / {gene.recessive})</span>
          </span>
          <select
            className="rounded-lg border border-white/10 bg-ink-900 px-2 py-1 font-mono text-mist-100"
            value={value[i]}
            onChange={(event) => onChange(value.map((pair, j) => (j === i ? event.target.value : pair)))}
          >
            {options(gene.letter).map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}

export function GeneticsSimulator() {
  const [genesInUse, setGenesInUse] = useState(1)
  const [parentA, setParentA] = useState<Genotype>(['Aa', 'Bb'])
  const [parentB, setParentB] = useState<Genotype>(['Aa', 'Bb'])
  const [sampleSize, setSampleSize] = useState(100)
  const [seed, setSeed] = useState(1)

  const a = useMemo(() => parentA.slice(0, genesInUse), [parentA, genesInUse])
  const b = useMemo(() => parentB.slice(0, genesInUse), [parentB, genesInUse])
  const cross = useMemo(() => punnett(a, b), [a, b])
  const sample = useMemo(() => sampleOffspring(a, b, sampleSize, seed), [a, b, sampleSize, seed])

  const chartData = [...cross.phenotypeCounts].map(([name, count]) => ({
    name,
    Teórico: Number(((count / cross.total) * 100).toFixed(1)),
    Muestra: Number((((sample.get(name) ?? 0) / sampleSize) * 100).toFixed(1)),
  }))

  const gridColumns = cross.gametesB.length

  const pairOf = (first: string, second: string) =>
    [a[0], b[0]].sort().join('×') === [first, second].sort().join('×')
  const preset = (genes: number, first: Genotype, second: Genotype) => {
    setGenesInUse(genes)
    setParentA(first)
    setParentB(second)
  }
  const reset = () => {
    preset(1, ['Aa', 'Bb'], ['Aa', 'Bb'])
    setSampleSize(100)
  }
  const guideSteps: GuideStep[] = [
    {
      label: 'Cruza dos homocigotos: AA × aa',
      hint: 'Elige AA en el progenitor 1 y aa en el 2. Toda la descendencia será Aa.',
      done: genesInUse === 1 && pairOf('AA', 'aa'),
    },
    {
      label: 'Haz un retrocruce: Aa × aa',
      hint: 'La mitad de las crías mostrará el carácter recesivo (1:1).',
      done: genesInUse === 1 && pairOf('Aa', 'aa'),
    },
    {
      label: 'Cambia a cruce dihíbrido',
      hint: 'Con AaBb × AaBb el cuadro tiene 16 casillas: busca la proporción 9:3:3:1.',
      done: genesInUse === 2,
    },
    {
      label: 'Pide 10 000 descendientes',
      hint: 'Compara las barras amarillas (muestra) con las cian (teoría).',
      done: sampleSize === 10000,
    },
  ]
  const scenarios: Scenario[] = [
    { label: 'F1 de Mendel', description: 'AA × aa: todos heterocigotos', apply: () => preset(1, ['AA', 'Bb'], ['aa', 'Bb']) },
    { label: 'F2 de Mendel', description: 'Aa × Aa: proporción 3:1', apply: () => preset(1, ['Aa', 'Bb'], ['Aa', 'Bb']) },
    { label: 'Retrocruce', description: 'Aa × aa: proporción 1:1', apply: () => preset(1, ['Aa', 'Bb'], ['aa', 'Bb']) },
    { label: 'Dihíbrido F2', description: 'AaBb × AaBb: proporción 9:3:3:1', apply: () => preset(2, ['Aa', 'Bb'], ['Aa', 'Bb']) },
  ]

  return (
    <div className="space-y-4">
      <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={reset} />
      <div className="space-y-4">
        <div className="panel grid gap-5 p-5 @2xl:grid-cols-3">
          <GenotypePicker label="Progenitor 1" value={parentA} genesInUse={genesInUse} onChange={setParentA} />
          <GenotypePicker label="Progenitor 2" value={parentB} genesInUse={genesInUse} onChange={setParentB} />
          <div className="space-y-3">
            <p className="text-xs font-semibold text-mist-100">Tipo de cruce</p>
            <div className="flex gap-2">
              {[1, 2].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setGenesInUse(count)}
                  className={genesInUse === count ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
                >
                  {count === 1 ? 'Monohíbrido' : 'Dihíbrido'}
                </button>
              ))}
            </div>
            <p className="text-xs text-mist-500">
              Fenotipo P1: {phenotype(a)}
              <br />
              Fenotipo P2: {phenotype(b)}
            </p>
          </div>
        </div>

        <div className="grid gap-4 @4xl:grid-cols-2">
          <div className="panel overflow-x-auto p-5">
            <h3 className="mb-3 text-sm font-semibold text-mist-100">Cuadro de Punnett</h3>
            <table className="border-separate border-spacing-1 text-center font-mono text-xs">
              <thead>
                <tr>
                  <th />
                  {cross.gametesB.map((gamete, i) => (
                    <th key={i} className="px-2 py-1 text-glow-soft">
                      {gamete}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cross.grid.map((row, r) => (
                  <tr key={r}>
                    <th className="px-2 py-1 text-glow-soft">{cross.gametesA[r]}</th>
                    {row.map((cell, c) => {
                      const dominantAll = cell.every((pair) => pair !== pair.toLowerCase())
                      const recessiveAll = cell.every((pair) => pair === pair.toLowerCase())
                      return (
                        <td
                          key={c}
                          style={{ minWidth: `${Math.max(48, 320 / gridColumns)}px` }}
                          className={clsx(
                            'rounded-lg border px-2 py-2',
                            dominantAll && 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
                            recessiveAll && 'border-violet-400/25 bg-violet-400/10 text-violet-200',
                            !dominantAll && !recessiveAll && 'border-amber-400/25 bg-amber-400/10 text-amber-200',
                          )}
                        >
                          {cell.join('')}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-4 space-y-1 text-xs text-mist-300">
              {[...cross.phenotypeCounts].map(([name, count]) => (
                <li key={name}>
                  <span className="font-mono text-mist-50">
                    {count}/{cross.total}
                  </span>{' '}
                  · {name}
                </li>
              ))}
            </ul>
          </div>

          <div className="panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-mist-100">Teoría frente a muestra</h3>
              <div className="flex items-center gap-2 text-xs text-mist-300">
                Descendientes
                <select
                  className="rounded-lg border border-white/10 bg-ink-900 px-2 py-1 text-mist-100"
                  value={sampleSize}
                  onChange={(event) => setSampleSize(Number(event.target.value))}
                >
                  {[10, 100, 1000, 10000].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <button type="button" className="btn-secondary text-xs" onClick={() => setSeed((value) => value + 1)}>
                  Repetir
                </button>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" tick={axisStyle} tickLine={false} axisLine={false} interval={0} />
                <YAxis tick={axisStyle} tickLine={false} axisLine={false} unit="%" width={52} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={legendStyle} />
                <Bar dataKey="Teórico" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Muestra" fill="#fbbf24" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs text-mist-500">
              Con pocos descendientes la muestra se desvía de la proporción teórica; con miles se acerca a ella (ley de los
              grandes números).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
