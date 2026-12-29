import { describe, expect, it } from 'vitest'
import { buildProgram, correctConfig, initialState, PUMP_DELAY_MS, scan, step, type PlcState } from './engine'

const program = buildProgram(correctConfig)
const SCAN = 100

function press(state: PlcState, input: keyof PlcState['inputs'], value: boolean): PlcState {
  return { ...state, inputs: { ...state.inputs, [input]: value } }
}

describe('PLC ladder', () => {
  it('arranca con MARCHA y se mantiene al soltarla gracias al enclavamiento', () => {
    let state = scan(press(initialState(), 'MARCHA', true), program, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
    state = scan(press(state, 'MARCHA', false), program, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
    state = scan(press(state, 'PARO', true), program, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
  })

  it('sin enclavamiento el motor se para al soltar MARCHA', () => {
    const broken = buildProgram({ ...correctConfig, holdBranch: false })
    let state = scan(press(initialState(), 'MARCHA', true), broken, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
    state = scan(press(state, 'MARCHA', false), broken, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
  })

  it('con PARO programado como NA el motor no arranca', () => {
    const broken = buildProgram({ ...correctConfig, stopNegated: false })
    expect(scan(press(initialState(), 'MARCHA', true), broken, SCAN).outputs.MOTOR).toBe(false)
  })

  it('abrir la puerta para el motor y enciende el piloto', () => {
    let state = scan(press(initialState(), 'MARCHA', true), program, SCAN)
    state = scan(press(press(state, 'MARCHA', false), 'PUERTA_OK', false), program, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
    expect(state.outputs.PILOTO).toBe(true)
  })

  it('la bomba arranca cuando el TON alcanza su tiempo', () => {
    let state = scan(press(initialState(), 'MARCHA', true), program, SCAN)
    const scansToDelay = PUMP_DELAY_MS / SCAN
    // The timer already counts in the first scan: the coil writes MOTOR before the TON rung runs.
    for (let i = 2; i < scansToDelay; i++) state = scan(state, program, SCAN)
    expect(state.outputs.BOMBA).toBe(false)
    state = scan(state, program, SCAN)
    expect(state.outputs.BOMBA).toBe(true)
  })

  it('un cambio de entrada a mitad de ciclo no se ve hasta el ciclo siguiente', () => {
    // Read inputs, then press MARCHA while the program runs.
    let state = step(initialState(), program, SCAN)
    state = press(state, 'MARCHA', true)
    state = scan(state, program, SCAN)
    expect(state.outputs.MOTOR).toBe(false)
    state = scan(state, program, SCAN)
    expect(state.outputs.MOTOR).toBe(true)
  })
})
