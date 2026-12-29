import type { ComponentType, LazyExoticComponent } from 'react'

export type SimulatorCategory = 'manufacturing' | 'biology'

export type SimulatorStatus = 'available' | 'planned'

/** A sub-feature of a simulator (e.g. MES, OEE and WMS inside the DMS platform). */
export interface SimulatorModule {
  name: string
  description: string
}

export interface SimulatorDefinition {
  slug: string
  title: string
  tagline: string
  description: string
  category: SimulatorCategory
  status: SimulatorStatus
  accent: 'cyan' | 'amber' | 'emerald' | 'violet'
  /** Key resolved by `simulatorIcons`; keeps this file free of React component imports. */
  icon: string
  learningGoals: string[]
  modules?: SimulatorModule[]
  /** Existing app route that already implements the simulator (e.g. the CNC factory). */
  externalRoute?: string
  /** Lazily loaded in-browser engine/UI. Only set for `available` simulators without `externalRoute`. */
  component?: LazyExoticComponent<ComponentType>
}

export const categoryLabels: Record<SimulatorCategory, string> = {
  manufacturing: 'Manufacturing and industry',
  biology: 'Biology',
}
