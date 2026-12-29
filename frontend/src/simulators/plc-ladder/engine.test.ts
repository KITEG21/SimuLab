import { describe, expect, it } from 'vitest'
import { buildProgram, correctConfig, initialState, PUMP_DELAY_MS, scan, step, type PlcState } from './engine'

const program = buildProgram(correctConfig)
const SCAN = 100

function press(state: PlcState, input: keyof PlcState['inputs'], value: boolean): PlcState {
  return { ...state, inputs: { ...state.inputs, [input]: value } }
}

describe('PLC ladder', () => {
  it('starts with START and keeps running after release thanks to the latch', () => {
    let state = scan(press(initialState(), 'START', true), program, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
    state = scan(press(state, 'START', false), program, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
    state = scan(press(state, 'STOP', true), program, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
  })

  it('without the latch the motor stops when START is released', () => {
    const broken = buildProgram({ ...correctConfig, holdBranch: false })
    let state = scan(press(initialState(), 'START', true), broken, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
    state = scan(press(state, 'START', false), broken, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
  })

  it('with STOP programmed as NO the motor does not start', () => {
    const broken = buildProgram({ ...correctConfig, stopNegated: false })
    expect(scan(press(initialState(), 'START', true), broken, SCAN).outputs.MOTOR).toBe(false)
  })

  it('opening the door stops the motor and turns on the lamp', () => {
    let state = scan(press(initialState(), 'START', true), program, SCAN)
    state = scan(press(press(state, 'START', false), 'DOOR_OK', false), program, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
    expect(state.outputs.LAMP).toBe(true)
  })

  it('the pump starts when the TON reaches its preset', () => {
    let state = scan(press(initialState(), 'START', true), program, SCAN)
    const scansToDelay = PUMP_DELAY_MS / SCAN
    // The timer already counts in the first scan: the coil writes MOTOR before the TON rung runs.
    for (let i = 2; i < scansToDelay; i++) state = scan(state, program, SCAN)
    expect(state.outputs.PUMP).toBe(false)
    state = scan(state, program, SCAN)
    expect(state.outputs.PUMP).toBe(true)
  })

  it('an input change in the middle of a scan is not seen until the next scan', () => {
    // Read inputs, then press START while the program runs.
    let state = step(initialState(), program, SCAN)
    state = press(state, 'START', true)
    state = scan(state, program, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
    state = scan(state, program, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
  })
})
