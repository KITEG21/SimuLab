/** Mendelian crosses for one or two genes (Mendel's peas). Pure functions, no React. */

export interface Gene {
  letter: string
  dominant: string
  recessive: string
}

export const genes: Gene[] = [
  { letter: 'A', dominant: 'Semilla lisa', recessive: 'Semilla rugosa' },
  { letter: 'B', dominant: 'Color amarillo', recessive: 'Color verde' },
]

/** A genotype is one two-letter pair per gene, e.g. ['Aa', 'Bb']. */
export type Genotype = string[]

export interface CrossResult {
  gametesA: string[]
  gametesB: string[]
  /** grid[row][col] = offspring genotype pairs, e.g. ['Aa','Bb']. */
  grid: Genotype[][]
  genotypeCounts: Map<string, number>
  phenotypeCounts: Map<string, number>
  total: number
}

/** Distinct gametes: for each gene pick one allele, combine across genes (independent assortment). */
export function gametes(genotype: Genotype): string[] {
  let result = ['']
  for (const pair of genotype) {
    const alleles = [...new Set(pair.split(''))]
    result = result.flatMap((prefix) => alleles.map((allele) => prefix + allele))
  }
  return result
}

/** Canonical pair ordering: dominant first (Aa, never aA). */
export function normalizePair(pair: string): string {
  return pair.split('').sort((a, b) => (a === a.toUpperCase() ? -1 : 1) - (b === b.toUpperCase() ? -1 : 1)).join('')
}

function combine(gameteA: string, gameteB: string, geneCount: number): Genotype {
  return Array.from({ length: geneCount }, (_, i) => normalizePair(gameteA[i] + gameteB[i]))
}

export function phenotype(genotype: Genotype): string {
  return genotype
    .map((pair, i) => (pair !== pair.toLowerCase() ? genes[i].dominant : genes[i].recessive))
    .join(' · ')
}

/** Full Punnett square, counting every cell with equal weight (gametes are listed with multiplicity). */
export function punnett(parentA: Genotype, parentB: Genotype): CrossResult {
  const geneCount = parentA.length
  const expand = (genotype: Genotype) => {
    // Keep duplicates so homozygous parents give a full row/column, like the textbook square.
    let result = ['']
    for (const pair of genotype) {
      result = result.flatMap((prefix) => pair.split('').map((allele) => prefix + allele))
    }
    return result
  }
  const gametesA = geneCount === 1 ? expand(parentA) : gametes(parentA)
  const gametesB = geneCount === 1 ? expand(parentB) : gametes(parentB)
  const grid = gametesA.map((a) => gametesB.map((b) => combine(a, b, geneCount)))

  const genotypeCounts = new Map<string, number>()
  const phenotypeCounts = new Map<string, number>()
  for (const cell of grid.flat()) {
    const g = cell.join(' ')
    genotypeCounts.set(g, (genotypeCounts.get(g) ?? 0) + 1)
    const p = phenotype(cell)
    phenotypeCounts.set(p, (phenotypeCounts.get(p) ?? 0) + 1)
  }
  return { gametesA, gametesB, grid, genotypeCounts, phenotypeCounts, total: grid.flat().length }
}

/** mulberry32 */
export function makeRandom(seed: number) {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Draw `n` random offspring from the cross: one random gamete from each parent, per offspring. */
export function sampleOffspring(parentA: Genotype, parentB: Genotype, n: number, seed: number) {
  const random = makeRandom(seed)
  const pick = (genotype: Genotype) =>
    genotype.map((pair) => pair[random() < 0.5 ? 0 : 1]).join('')
  const geneCount = parentA.length
  const phenotypeCounts = new Map<string, number>()
  for (let i = 0; i < n; i++) {
    const child = combine(pick(parentA), pick(parentB), geneCount)
    const p = phenotype(child)
    phenotypeCounts.set(p, (phenotypeCounts.get(p) ?? 0) + 1)
  }
  return phenotypeCounts
}
