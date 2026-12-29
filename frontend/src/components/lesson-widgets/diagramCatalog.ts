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
  'mill-axes': {
    title: 'Axes of a vertical mill',
    caption: 'Axes of a vertical mill per ISO 841: Z is the spindle axis and the positive direction moves the tool away from the part.',
    height: 300,
    render: MillAxes,
  },
  'lathe-axes': {
    title: 'Axes of a lathe',
    caption: 'Axes of a lathe: Z follows the spindle axis and moves away from the chuck; X is radial and moves away from the axis.',
    height: 300,
    render: LatheAxes,
  },
  'machine-work-zero': {
    title: 'Machine zero and work zero',
    caption: 'The G54 offset stores where the work zero is relative to the machine zero; the program is written from the work zero.',
    height: 300,
    render: MachineWorkZero,
  },
  'cutter-compensation': {
    title: 'G41 cutter radius compensation',
    caption: 'Outside contour cut clockwise with G41: the cutter stays to the left of the feed direction, outside the part.',
    height: 300,
    render: RadiusCompensation,
  },
  'climb-conventional': {
    title: 'Climb and conventional milling',
    caption: 'With the same feed, the direction of rotation decides whether the edge enters at the thick or the thin end of the chip.',
    height: 300,
    render: ClimbConventional,
  },
  'g81-cycle': {
    title: 'G81 drilling cycle with G98 and G99',
    caption: 'Side view of a G81 cycle: rapid approach to R, feed drilling and retract to R (G99) or to the initial plane (G98).',
    height: 306,
    render: DrillCycle,
  },
  'g71-cycle': {
    title: 'G71 roughing and G70 finishing',
    caption: 'G71 splits the material into passes parallel to Z and leaves finishing stock; G70 then follows the final profile.',
    height: 306,
    render: LatheRoughing,
  },
  'plc-scan': {
    title: 'PLC scan cycle',
    caption: 'The PLC reads every input, runs the program on that snapshot and writes the outputs. A change can wait almost two cycles.',
    height: 306,
    render: PlcScan,
  },
  isa95: {
    title: 'ISA-95 levels',
    caption: 'The ISA-95 pyramid: the higher the level, the slower and more business-oriented the decisions.',
    height: 290,
    render: Isa95,
  },
  'oee-times': {
    title: 'From planned time to OEE',
    caption: 'Each OEE factor is the ratio between two consecutive bars.',
    height: 296,
    render: OeeTimes,
  },
  'tolerances-fits': {
    title: 'Tolerance zones and fits',
    caption: 'ISO 286 tolerance zones for Ø20: the position of the shaft relative to the H7 hole decides the type of fit.',
    height: 300,
    render: FitsDiagram,
  },
  'mqtt-pubsub': {
    title: 'Publish and subscribe in MQTT',
    caption: 'Machines publish on their topics; the broker delivers each message to the subscribers whose filter matches.',
    height: 276,
    render: MqttPubSub,
  },
  'ladder-start-stop': {
    title: 'Start-stop with a latch in ladder',
    caption: 'The start-stop circuit: START turns it on, the MOTOR contact itself keeps it on, and STOP or the door cut it.',
    height: 280,
    render: LadderStartStop,
  },
  'five-axis': {
    title: 'Rotary axes and a trunnion table',
    caption: 'Rotary axes A, B and C turn around X, Y and Z. A trunnion table combines A (tilt) and C (rotate).',
    height: 300,
    render: FiveAxis,
  },
}
