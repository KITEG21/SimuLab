import { describe, expect, it } from 'vitest'
import { parseGcode, type GcodeMode } from './gcode'
import fixtures from './gcode-fixtures.json'

const lathe = `G21 G18 G40 G99
G50 S3000
T0101
G96 S200 M03
G00 X42. Z2.
G00 X26.
G01 Z0 F0.1
G01 X30. Z-2.
G01 Z-25. F0.2
G01 X36. Z-35.
G01 X42.
G00 Z2.`

describe('parseGcode · mill', () => {
  it('measures an I/J arc as a quarter circle', () => {
    const result = parseGcode(`G21 G90 G17
G00 X0 Y0 Z5.
G00 X30. Y0.
G01 Z-1. F150.
G03 X0 Y30. I-30. J0 F400.
G00 Z5.`)
    // 6 mm plunge (Z5 → Z-1) + a quarter circle of radius 30.
    expect(result.cutLength).toBeCloseTo(6 + (Math.PI * 30) / 2, 1)
    expect(result.warnings).toEqual([])
  })

  it('warns about a G00 in XY inside the material', () => {
    const result = parseGcode(`G21 G90
G00 X0 Y0 Z10.
G01 Z-1. F150.
G00 X10.`)
    expect(result.warnings.map((w) => w.line)).toEqual([4])
  })

  it('requires G43 after a tool change', () => {
    const program = `G21 G90
T1 M06
G00 X0 Y0
G00 Z10.
G01 Z-1. F100.`
    expect(parseGcode(program).warnings[0].message).toContain('G43')
    expect(parseGcode(program.replace('G00 Z10.', 'G43 H1 Z10.')).warnings).toEqual([])
  })

  it('expands a G81 cycle into approach, drilling and retract for every hole', () => {
    const result = parseGcode(`G21 G90 G17
G00 X0 Y0 Z20.
G98 G81 X20. Y20. Z-12. R2. F100.
X40.
G80`)
    const cuts = result.segments.filter((s) => s.kind === 'cut')
    expect(cuts).toHaveLength(2)
    expect(cuts.every((s) => s.points.at(-1)!.z === -12)).toBe(true)
    // G98: retract to the initial plane (Z20) between holes.
    expect(result.segments.at(-1)!.points.at(-1)!.z).toBe(20)
  })
})

describe('parseGcode · lathe', () => {
  it('works in diameter and estimates the time with G96 and G50', () => {
    const result = parseGcode(lathe, 'lathe')
    expect(result.warnings).toEqual([])
    expect(result.bounds.maxY).toBe(21) // X42 diameter = 21 radius
    expect(result.seconds).not.toBeNull()
    expect(result.seconds!).toBeGreaterThan(4)
    expect(result.seconds!).toBeLessThan(15)
  })

  it('warns about G96 without a G50 limit', () => {
    const result = parseGcode(lathe.replace('G50 S3000\n', ''), 'lathe')
    expect(result.warnings.some((w) => w.message.includes('G50'))).toBe(true)
  })
})

// Shared with the server's interpreter (GcodeInterpreterTests.cs): both must agree on warnings and cut length.
describe('parseGcode · cases shared with the server', () => {
  it.each(fixtures)('$name', ({ program, mode, warningLines, cutLength }) => {
    const result = parseGcode(program, mode as GcodeMode)
    expect(result.warnings.map((w) => w.line)).toEqual(warningLines)
    expect(Math.abs(result.cutLength - cutLength)).toBeLessThan(0.05)
  })
})
