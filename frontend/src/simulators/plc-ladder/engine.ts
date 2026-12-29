/**
 * Educational PLC: a fixed ladder program for a machine cell, executed with a real scan cycle.
 *
 * - Physical inputs are copied to the process image only in the "read inputs" phase, so a change in the middle of
 *   a scan is not seen until the next one.
 * - Rungs run top to bottom on the image; a coil writes the image immediately, so later rungs see the new value.
 * - Physical outputs are copied from the image only in the "write outputs" phase.
 *
 * The program can be "broken" in the ways learners usually break it (no self-holding branch, stop button
 * programmed as a normally open contact, door interlock missing) so they can find and fix the fault.
 */

export type InputName = 'MARCHA' | 'PARO' | 'PUERTA_OK'
export type OutputName = 'MOTOR' | 'BOMBA' | 'PILOTO'
export type VarName = InputName | OutputName | 'T1'

export const inputNames: InputName[] = ['MARCHA', 'PARO', 'PUERTA_OK']
export const outputNames: OutputName[] = ['MOTOR', 'BOMBA', 'PILOTO']

export interface Contact {
  variable: VarName
  /** Normally closed (NC): passes when the variable is 0. */
  negated: boolean
}

export interface Rung {
  id: string
  label: string
  /** Parallel branches (OR); each branch is a series of contacts (AND). */
  branches: Contact[][]
  /** Contacts in series after the parallel block. */
  series: Contact[]
  coil: { variable: OutputName | 'T1'; kind: 'coil' | 'ton'; presetMs?: number }
}

export interface ProgramConfig {
  /** Self-holding branch with a MOTOR contact in parallel with MARCHA. */
  holdBranch: boolean
  /** PARO programmed as a normally closed contact (correct) or normally open (fault). */
  stopNegated: boolean
  /** PUERTA_OK in series in the motor rung. */
  doorInterlock: boolean
}

export const correctConfig: ProgramConfig = { holdBranch: true, stopNegated: true, doorInterlock: true }

export const PUMP_DELAY_MS = 3000

export function buildProgram(config: ProgramConfig): Rung[] {
  const series: Contact[] = [{ variable: 'PARO', negated: config.stopNegated }]
  if (config.doorInterlock) series.push({ variable: 'PUERTA_OK', negated: false })
  return [
    {
      id: 'r1',
      label: 'Marcha-paro del husillo',
      branches: config.holdBranch
        ? [[{ variable: 'MARCHA', negated: false }], [{ variable: 'MOTOR', negated: false }]]
        : [[{ variable: 'MARCHA', negated: false }]],
      series,
      coil: { variable: 'MOTOR', kind: 'coil' },
    },
    {
      id: 'r2',
      label: 'Retardo de la taladrina',
      branches: [[{ variable: 'MOTOR', negated: false }]],
      series: [],
      coil: { variable: 'T1', kind: 'ton', presetMs: PUMP_DELAY_MS },
    },
    {
      id: 'r3',
      label: 'Bomba de taladrina',
      branches: [[{ variable: 'T1', negated: false }]],
      series: [],
      coil: { variable: 'BOMBA', kind: 'coil' },
    },
    {
      id: 'r4',
      label: 'Piloto de puerta abierta',
      branches: [[{ variable: 'PUERTA_OK', negated: true }]],
      series: [],
      coil: { variable: 'PILOTO', kind: 'coil' },
    },
  ]
}

export type Image = Record<VarName, boolean>

export interface PlcState {
  /** What the field devices are doing right now. */
  inputs: Record<InputName, boolean>
  /** Process image: the only data the program reads and writes. */
  image: Image
  /** What the output terminals are driving. */
  outputs: Record<OutputName, boolean>
  /** TON accumulated time. */
  timerMs: number
  /** Next phase: 0 = read inputs, 1…n = rung n, n + 1 = write outputs. */
  phase: number
  scans: number
}

export function initialState(): PlcState {
  return {
    inputs: { MARCHA: false, PARO: false, PUERTA_OK: true },
    image: { MARCHA: false, PARO: false, PUERTA_OK: false, MOTOR: false, BOMBA: false, PILOTO: false, T1: false },
    outputs: { MOTOR: false, BOMBA: false, PILOTO: false },
    timerMs: 0,
    phase: 0,
    scans: 0,
  }
}

export const contactPasses = (contact: Contact, image: Image) => image[contact.variable] !== contact.negated

export function rungPower(rung: Rung, image: Image) {
  const parallel = rung.branches.some((branch) => branch.every((contact) => contactPasses(contact, image)))
  return parallel && rung.series.every((contact) => contactPasses(contact, image))
}

export const phaseCount = (program: Rung[]) => program.length + 2

export function phaseLabel(phase: number, program: Rung[]) {
  if (phase === 0) return 'Leer entradas'
  if (phase <= program.length) return `Ejecutar ${program[phase - 1].label.toLowerCase()}`
  return 'Escribir salidas'
}

/**
 * Executes one phase of the scan. `scanMs` is the time a whole scan represents, used by the timer.
 */
export function step(state: PlcState, program: Rung[], scanMs: number): PlcState {
  const next: PlcState = { ...state, image: { ...state.image }, outputs: { ...state.outputs } }
  if (state.phase === 0) {
    for (const name of inputNames) next.image[name] = state.inputs[name]
  } else if (state.phase <= program.length) {
    const rung = program[state.phase - 1]
    const power = rungPower(rung, next.image)
    if (rung.coil.kind === 'ton') {
      next.timerMs = power ? Math.min(state.timerMs + scanMs, rung.coil.presetMs ?? 0) : 0
      next.image.T1 = power && next.timerMs >= (rung.coil.presetMs ?? 0)
    } else {
      next.image[rung.coil.variable] = power
    }
  } else {
    for (const name of outputNames) next.outputs[name] = next.image[name]
  }
  next.phase = (state.phase + 1) % phaseCount(program)
  if (next.phase === 0) next.scans = state.scans + 1
  return next
}

/** Runs the rest of the current scan and a complete one if the scan was already finished. */
export function scan(state: PlcState, program: Rung[], scanMs: number): PlcState {
  let next = step(state, program, scanMs)
  while (next.phase !== 0) next = step(next, program, scanMs)
  return next
}
