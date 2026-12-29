import { describe, expect, it } from 'vitest'
import { isNumericAnswer, parseExercise, taskId } from './lessonTasks'

describe('tareas de lección', () => {
  it('usa la clave que asigna el servidor', () => {
    expect(taskId('exercise\nid: t3\npregunta: ¿?')).toBe('t3')
    expect(taskId('gcode-viewer\n@id t1\n@objetivo sin-avisos\nG00 X0')).toBe('t1')
  })

  it('usa una clave local estable fuera de una lección', () => {
    expect(taskId('exercise\npregunta: ¿2+2?')).toBe(taskId('exercise\npregunta: ¿2+2?'))
    expect(taskId('exercise\npregunta: ¿2+2?')).toMatch(/^local-/)
  })

  it('lee el enunciado sin necesitar la respuesta, que no llega al navegador', () => {
    const spec = parseExercise('id: t1\npregunta: Calcula n\ntolerancia: 1\nunidad: rpm\npista: n = 1000·Vc/(π·D)')
    expect(spec).toEqual({ question: 'Calcula n', tolerance: 1, unit: 'rpm', hint: 'n = 1000·Vc/(π·D)' })
    expect(parseExercise('unidad: rpm')).toBeNull()
  })

  it('acepta coma decimal y signo menos tipográfico', () => {
    expect(isNumericAnswer('3,6')).toBe(true)
    expect(isNumericAnswer('−0,02')).toBe(true)
    expect(isNumericAnswer('')).toBe(false)
    expect(isNumericAnswer('tres')).toBe(false)
  })
})
