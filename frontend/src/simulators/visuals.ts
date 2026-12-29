import { Cpu, Dna, Factory, FlaskConical, Layers, Leaf, PawPrint } from 'lucide-react'
import type { ComponentType } from 'react'
import type { SimulatorDefinition } from './types'

type IconComponent = ComponentType<{ className?: string }>

export const simulatorIcons: Record<string, IconComponent> = {
  factory: Factory,
  layers: Layers,
  cpu: Cpu,
  leaf: Leaf,
  dna: Dna,
  paw: PawPrint,
  flask: FlaskConical,
}

export const accentStyles: Record<SimulatorDefinition['accent'], string> = {
  cyan: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  emerald: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  violet: 'border-violet-400/25 bg-violet-400/10 text-violet-300',
}

export function simulatorHref(simulator: SimulatorDefinition) {
  return simulator.externalRoute ?? `/simulators/${simulator.slug}`
}
