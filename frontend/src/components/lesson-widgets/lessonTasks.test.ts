import { describe, expect, it } from 'vitest'
import { isNumericAnswer, parseExercise, taskId } from './lessonTasks'

describe('lesson tasks', () => {
  it('uses the key assigned by the server', () => {
    expect(taskId('exercise\nid: t3\nquestion: ?')).toBe('t3')
    expect(taskId('gcode-viewer\n@id t1\n@objective no-warnings\nG00 X0')).toBe('t1')
  })

  it('uses a stable local key outside a lesson', () => {
    expect(taskId('exercise\nquestion: 2+2?')).toBe(taskId('exercise\nquestion: 2+2?'))
    expect(taskId('exercise\nquestion: 2+2?')).toMatch(/^local-/)
  })

  it('reads the prompt without needing the answer, which never reaches the browser', () => {
    const spec = parseExercise('id: t1\nquestion: Compute n\ntolerance: 1\nunit: rpm\nhint: n = 1000·Vc/(π·D)')
    expect(spec).toEqual({ question: 'Compute n', tolerance: 1, unit: 'rpm', hint: 'n = 1000·Vc/(π·D)' })
    expect(parseExercise('unit: rpm')).toBeNull()
  })

  it('accepts thousands separators, a decimal comma and the typographic minus sign', () => {
    expect(isNumericAnswer('1,146')).toBe(true)
    expect(isNumericAnswer('3,6')).toBe(true)
    expect(isNumericAnswer('−0,02')).toBe(true)
    expect(isNumericAnswer('')).toBe(false)
    expect(isNumericAnswer('three')).toBe(false)
  })
})
