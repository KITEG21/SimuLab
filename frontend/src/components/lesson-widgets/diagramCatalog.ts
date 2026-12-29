import type { ReactNode } from 'react'
import {
  ClimbConventional,
  DrillCycle,
  FitsDiagram,
  FiveAxis,
  Isa95,
  LadderStartStop,
  LatheAxes,
  LatheRoughing,
  MachineWorkZero,
  MillAxes,
  MqttPubSub,
  OeeTimes,
  PlcScan,
  RadiusCompensation,
} from './diagrams'

/** Catalogue of lesson diagrams: the key is what a `diagram` widget names in the lesson Markdown. */
export interface DiagramDefinition {
  title: string
  caption: string
  height: number
  render: () => ReactNode
}

export const diagrams: Record<string, DiagramDefinition> = {
  'ejes-fresadora': {
    title: 'Ejes de una fresadora vertical',
    caption: 'Ejes de una fresadora vertical según ISO 841: Z es el eje del husillo y el sentido positivo aleja la herramienta de la pieza.',
    height: 300,
    render: MillAxes,
  },
  'ejes-torno': {
    title: 'Ejes de un torno',
    caption: 'Ejes de un torno: Z sigue el eje de giro y se aleja del plato; X es radial y se aleja del eje.',
    height: 300,
    render: LatheAxes,
  },
  'cero-maquina-pieza': {
    title: 'Cero de máquina y cero de pieza',
    caption: 'El corrector G54 guarda dónde está el cero de pieza respecto al cero de máquina; el programa se escribe desde el cero de pieza.',
    height: 300,
    render: MachineWorkZero,
  },
  'compensacion-radio': {
    title: 'Compensación de radio G41',
    caption: 'Contorno exterior recorrido en sentido horario con G41: la fresa queda a la izquierda del avance, fuera de la pieza.',
    height: 300,
    render: RadiusCompensation,
  },
  'concordancia-oposicion': {
    title: 'Fresado en concordancia y en oposición',
    caption: 'Con el mismo avance, el sentido de giro decide si el filo entra por la parte gruesa de la viruta o por la fina.',
    height: 300,
    render: ClimbConventional,
  },
  'ciclo-g81': {
    title: 'Ciclo de taladrado G81 con G98 y G99',
    caption: 'Vista lateral de un ciclo G81: aproximación en rápido hasta R, taladrado con avance y retirada a R (G99) o al plano inicial (G98).',
    height: 306,
    render: DrillCycle,
  },
  'ciclo-g71': {
    title: 'Desbaste G71 y acabado G70',
    caption: 'G71 reparte el material en pasadas paralelas a Z y deja sobremetal; G70 recorre después el perfil final.',
    height: 306,
    render: LatheRoughing,
  },
  'scan-plc': {
    title: 'Ciclo de scan de un PLC',
    caption: 'El PLC lee todas las entradas, ejecuta el programa sobre esa foto y escribe las salidas. Un cambio puede esperar casi dos ciclos.',
    height: 306,
    render: PlcScan,
  },
  isa95: {
    title: 'Niveles de ISA-95',
    caption: 'Pirámide de ISA-95: cuanto más arriba, más lentas y más de negocio son las decisiones.',
    height: 290,
    render: Isa95,
  },
  'oee-tiempos': {
    title: 'Del tiempo planificado al OEE',
    caption: 'Cada factor del OEE es el cociente entre dos barras consecutivas.',
    height: 296,
    render: OeeTimes,
  },
  'tolerancias-ajustes': {
    title: 'Zonas de tolerancia y ajustes',
    caption: 'Zonas de tolerancia ISO 286 para Ø20: la posición del eje respecto al agujero H7 decide el tipo de ajuste.',
    height: 300,
    render: FitsDiagram,
  },
  'mqtt-pubsub': {
    title: 'Publicación y suscripción en MQTT',
    caption: 'Las máquinas publican en sus temas; el broker entrega cada mensaje a los suscriptores cuyo filtro coincide.',
    height: 276,
    render: MqttPubSub,
  },
  'ladder-marcha-paro': {
    title: 'Marcha-paro con enclavamiento en ladder',
    caption: 'El circuito marcha-paro: MARCHA arranca, el contacto del propio MOTOR lo mantiene y PARO o la puerta lo cortan.',
    height: 280,
    render: LadderStartStop,
  },
  'cinco-ejes': {
    title: 'Ejes rotativos y mesa basculante',
    caption: 'Los ejes rotativos A, B y C giran alrededor de X, Y y Z. Una mesa basculante combina A (inclina) y C (gira).',
    height: 300,
    render: FiveAxis,
  },
}
