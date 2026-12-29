import { lazy } from 'react'
import type { SimulatorDefinition } from './types'

/**
 * Single source of truth for every simulator in the platform.
 * To add one: create its component under `src/simulators/<slug>/`, then register it here.
 */
export const simulators: SimulatorDefinition[] = [
  {
    slug: 'cnc-factory',
    title: 'Fábrica CNC',
    tagline: 'Fresadoras y tornos conectados con OEE en vivo',
    description:
      'Planta virtual con tres máquinas CNC, lotes de producción, perfiles de fallo, telemetría en tiempo real y laboratorio IIoT sobre MQTT.',
    category: 'manufacturing',
    status: 'available',
    accent: 'cyan',
    icon: 'factory',
    externalRoute: '/machines',
    learningGoals: [
      'Operar una orden de producción y leer el estado de la máquina',
      'Calcular e interpretar disponibilidad, rendimiento y calidad',
      'Entender el flujo de eventos MQTT de una planta conectada',
    ],
  },
  {
    slug: 'dms-platform',
    title: 'Plataforma DMS',
    tagline: 'MES, OEE y WMS en un único sistema de gestión',
    description:
      'Sistema de gestión de planta (Digital Manufacturing System) que integra la ejecución de producción, la eficiencia de equipos y la logística de almacén.',
    category: 'manufacturing',
    status: 'available',
    accent: 'amber',
    icon: 'layers',
    learningGoals: [
      'Seguir una orden desde la planificación hasta el producto terminado',
      'Conectar métricas de máquina con decisiones de producción',
      'Gestionar stock, ubicaciones y abastecimiento de línea',
    ],
    modules: [
      { name: 'MES', description: 'Órdenes de fabricación, rutas, trazabilidad y registro de operaciones.' },
      { name: 'OEE', description: 'Disponibilidad, rendimiento y calidad calculados en vivo para cada máquina.' },
      { name: 'WMS', description: 'Recepción, ubicaciones, picking, inventario y reposición.' },
    ],
    component: lazy(() => import('./dms/DmsSimulator').then((m) => ({ default: m.DmsSimulator }))),
  },
  {
    slug: 'plc-ladder',
    title: 'PLC y lógica ladder',
    tagline: 'Marcha-paro, enclavamientos y ciclo de scan',
    description:
      'Un PLC que gobierna el husillo, la bomba de taladrina y la puerta de una máquina. Pulsa, abre la puerta, ejecuta el scan fase a fase y repara programas con fallos típicos.',
    category: 'manufacturing',
    status: 'available',
    accent: 'emerald',
    icon: 'cpu',
    learningGoals: [
      'Leer un esquema ladder: contactos NA y NC, bobinas y ramas en paralelo',
      'Entender el enclavamiento marcha-paro y el retardo con un temporizador TON',
      'Distinguir campo, imagen de proceso y salidas físicas en el ciclo de scan',
    ],
    component: lazy(() => import('./plc-ladder/PlcLadderSimulator').then((m) => ({ default: m.PlcLadderSimulator }))),
  },
  {
    slug: 'population-dynamics',
    title: 'Dinámica de poblaciones',
    tagline: 'Crecimiento logístico y capacidad de carga',
    description:
      'Explora cómo crece una población con recursos limitados. Ajusta la tasa de crecimiento, la capacidad de carga y la población inicial, y observa la curva en S.',
    category: 'biology',
    status: 'available',
    accent: 'emerald',
    icon: 'leaf',
    learningGoals: [
      'Distinguir crecimiento exponencial de crecimiento logístico',
      'Interpretar la capacidad de carga (K) y la tasa intrínseca (r)',
      'Predecir el efecto de cambiar los parámetros antes de simular',
    ],
    component: lazy(() =>
      import('./population/PopulationSimulator').then((m) => ({ default: m.PopulationSimulator })),
    ),
  },
  {
    slug: 'genetics',
    title: 'Genética mendeliana',
    tagline: 'Cuadros de Punnett y probabilidades de herencia',
    description:
      'Cruza genotipos, calcula proporciones fenotípicas y verifica los resultados con simulaciones de muchas crías.',
    category: 'biology',
    status: 'available',
    accent: 'violet',
    icon: 'dna',
    learningGoals: [
      'Construir cuadros de Punnett monohíbridos y dihíbridos',
      'Distinguir genotipo y fenotipo, dominancia y recesividad',
      'Comparar la proporción teórica con una muestra aleatoria',
    ],
    component: lazy(() => import('./genetics/GeneticsSimulator').then((m) => ({ default: m.GeneticsSimulator }))),
  },
  {
    slug: 'predator-prey',
    title: 'Depredador y presa',
    tagline: 'Ciclos de Lotka–Volterra en un ecosistema',
    description:
      'Modela cómo interactúan dos poblaciones: las presas alimentan a los depredadores y estos las controlan. Explora los ciclos y el punto de equilibrio.',
    category: 'biology',
    status: 'available',
    accent: 'amber',
    icon: 'paw',
    learningGoals: [
      'Interpretar las oscilaciones acopladas de dos poblaciones',
      'Calcular el punto de equilibrio y comprobar que es estable en el tiempo',
      'Leer un diagrama de fases como una órbita cerrada',
    ],
    component: lazy(() =>
      import('./predator-prey/PredatorPreySimulator').then((m) => ({ default: m.PredatorPreySimulator })),
    ),
  },
  {
    slug: 'enzyme-kinetics',
    title: 'Cinética enzimática',
    tagline: 'Michaelis–Menten e inhibición enzimática',
    description:
      'Observa cómo la velocidad de una reacción satura con el sustrato y cómo los inhibidores competitivos y no competitivos cambian Km y Vmax.',
    category: 'biology',
    status: 'available',
    accent: 'cyan',
    icon: 'flask',
    learningGoals: [
      'Interpretar Vmax y Km en la curva de saturación',
      'Distinguir inhibición competitiva y no competitiva',
      'Predecir cómo cambia la velocidad al variar el sustrato',
    ],
    component: lazy(() => import('./enzymes/EnzymeSimulator').then((m) => ({ default: m.EnzymeSimulator }))),
  },
]

export function findSimulator(slug: string | undefined): SimulatorDefinition | undefined {
  return simulators.find((simulator) => simulator.slug === slug)
}
