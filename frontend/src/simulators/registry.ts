import { lazy } from 'react'
import type { SimulatorDefinition } from './types'

/**
 * Single source of truth for every simulator in the platform.
 * To add one: create its component under `src/simulators/<slug>/`, then register it here.
 */
export const simulators: SimulatorDefinition[] = [
  {
    slug: 'cnc-factory',
    title: 'CNC factory',
    tagline: 'Connected mills and lathes with live OEE',
    description:
      'A virtual plant with three CNC machines, production batches, fault profiles, real-time telemetry and an IIoT lab over MQTT.',
    category: 'manufacturing',
    status: 'available',
    accent: 'cyan',
    icon: 'factory',
    externalRoute: '/machines',
    learningGoals: [
      'Run a production order and read the machine state',
      'Calculate and interpret availability, performance and quality',
      'Understand the MQTT event flow of a connected plant',
    ],
  },
  {
    slug: 'dms-platform',
    title: 'DMS platform',
    tagline: 'MES, OEE and WMS in a single management system',
    description:
      'A plant management system (Digital Manufacturing System) that brings together production execution, equipment efficiency and warehouse logistics.',
    category: 'manufacturing',
    status: 'available',
    accent: 'amber',
    icon: 'layers',
    learningGoals: [
      'Follow an order from planning to finished product',
      'Connect machine metrics with production decisions',
      'Manage stock, locations and line supply',
    ],
    modules: [
      { name: 'MES', description: 'Work orders, routings, traceability and operation logging.' },
      { name: 'OEE', description: 'Availability, performance and quality calculated live for each machine.' },
      { name: 'WMS', description: 'Receiving, locations, picking, inventory and replenishment.' },
    ],
    component: lazy(() => import('./dms/DmsSimulator').then((m) => ({ default: m.DmsSimulator }))),
  },
  {
    slug: 'plc-ladder',
    title: 'PLC and ladder logic',
    tagline: 'Start-stop, latches and the scan cycle',
    description:
      'A PLC that controls the spindle, the coolant pump and the door of a machine. Press buttons, open the door, run the scan phase by phase and repair programs with typical faults.',
    category: 'manufacturing',
    status: 'available',
    accent: 'emerald',
    icon: 'cpu',
    learningGoals: [
      'Read a ladder diagram: NO and NC contacts, coils and parallel branches',
      'Understand the start-stop latch and the delay with a TON timer',
      'Tell apart field, process image and physical outputs in the scan cycle',
    ],
    component: lazy(() => import('./plc-ladder/PlcLadderSimulator').then((m) => ({ default: m.PlcLadderSimulator }))),
  },
  {
    slug: 'population-dynamics',
    title: 'Population dynamics',
    tagline: 'Logistic growth and carrying capacity',
    description:
      'Explore how a population grows with limited resources. Adjust the growth rate, the carrying capacity and the initial population, and watch the S-curve.',
    category: 'biology',
    status: 'available',
    accent: 'emerald',
    icon: 'leaf',
    learningGoals: [
      'Tell exponential growth apart from logistic growth',
      'Interpret the carrying capacity (K) and the intrinsic rate (r)',
      'Predict the effect of changing the parameters before simulating',
    ],
    component: lazy(() =>
      import('./population/PopulationSimulator').then((m) => ({ default: m.PopulationSimulator })),
    ),
  },
  {
    slug: 'genetics',
    title: 'Mendelian genetics',
    tagline: 'Punnett squares and inheritance probabilities',
    description:
      'Cross genotypes, calculate phenotypic ratios and check the results with simulations of many offspring.',
    category: 'biology',
    status: 'available',
    accent: 'violet',
    icon: 'dna',
    learningGoals: [
      'Build monohybrid and dihybrid Punnett squares',
      'Tell apart genotype and phenotype, dominance and recessiveness',
      'Compare the theoretical ratio with a random sample',
    ],
    component: lazy(() => import('./genetics/GeneticsSimulator').then((m) => ({ default: m.GeneticsSimulator }))),
  },
  {
    slug: 'predator-prey',
    title: 'Predator and prey',
    tagline: 'Lotka–Volterra cycles in an ecosystem',
    description:
      'Model how two populations interact: prey feed the predators and the predators keep the prey in check. Explore the cycles and the equilibrium point.',
    category: 'biology',
    status: 'available',
    accent: 'amber',
    icon: 'paw',
    learningGoals: [
      'Interpret the coupled oscillations of two populations',
      'Calculate the equilibrium point and check that it stays constant over time',
      'Read a phase diagram as a closed orbit',
    ],
    component: lazy(() =>
      import('./predator-prey/PredatorPreySimulator').then((m) => ({ default: m.PredatorPreySimulator })),
    ),
  },
  {
    slug: 'enzyme-kinetics',
    title: 'Enzyme kinetics',
    tagline: 'Michaelis–Menten and enzyme inhibition',
    description:
      'See how the rate of a reaction saturates with substrate and how competitive and non-competitive inhibitors change Km and Vmax.',
    category: 'biology',
    status: 'available',
    accent: 'cyan',
    icon: 'flask',
    learningGoals: [
      'Interpret Vmax and Km on the saturation curve',
      'Tell competitive and non-competitive inhibition apart',
      'Predict how the rate changes as the substrate varies',
    ],
    component: lazy(() => import('./enzymes/EnzymeSimulator').then((m) => ({ default: m.EnzymeSimulator }))),
  },
]

export function findSimulator(slug: string | undefined): SimulatorDefinition | undefined {
  return simulators.find((simulator) => simulator.slug === slug)
}
