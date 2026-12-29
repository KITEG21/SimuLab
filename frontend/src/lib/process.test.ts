import { describe, expect, it } from 'vitest'
import { partProgram, performanceAt, realCycleSeconds, relativeWear, roughnessAt, vibrationZone } from './process'
import { parseGcode } from './gcode'

describe('modelo de proceso (espejo del backend)', () => {
  it('coincide con los valores de referencia de .NET y Python', () => {
    // Mismos valores que DomainModelTests.Golden_values_match_the_python_simulator.
    expect(realCycleSeconds(6, 100, 100)).toBeCloseTo(8.691, 9)
    expect(realCycleSeconds(6, 130, 130)).toBeCloseTo(6, 9)
    expect(roughnessAt(115)).toBeCloseTo(2.645, 9)
  })

  it('la velocidad desgasta con el cubo y el avance linealmente', () => {
    expect(relativeWear(130, 100)).toBeCloseTo(1.3 ** 3, 9)
    expect(relativeWear(100, 130)).toBeCloseTo(1.3, 9)
    expect(performanceAt(100, 100)).toBeCloseTo(0.69, 2)
  })

  it('clasifica la vibración en las zonas de ISO 10816/20816', () => {
    expect(vibrationZone(1.0)?.zone).toBe('B')
    expect(vibrationZone(3.2)?.zone).toBe('C')
    expect(vibrationZone(5)?.zone).toBe('D')
    expect(vibrationZone(null)).toBeNull()
  })

  it('genera programas de pieza sin avisos con la S y la F de los parámetros', () => {
    const mill = partProgram('Milling', 115, 100)
    expect(mill.program).toContain('S9151')
    expect(parseGcode(mill.program).warnings).toEqual([])

    const lathe = partProgram('Turning', 100, 115)
    expect(lathe.program).toContain('G96 S240')
    expect(lathe.program).toContain('F0.23')
    expect(parseGcode(lathe.program.replace('@torno\n', ''), 'lathe').warnings).toEqual([])
  })
})
