/**
 * Lesson tasks are the widgets a learner must solve before completing a lesson: numeric exercises and G-code
 * viewers with an `@objetivo`. The server sends each task block with a stable key (`id: t1` or `@id t2`) and
 * without answers or solutions; answers are checked through the API.
 */

/** Key of a task block, as assigned by the server; a content hash for blocks rendered outside a lesson. */
export function taskId(body: string) {
  for (const line of body.split(/\r?\n/)) {
    const match = line.trim().match(/^(?:id:|@id)\s*(\S+)$/)
    if (match) return match[1]
  }
  let hash = 0
  for (const char of body.trim()) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0
  return `local-${(hash >>> 0).toString(36)}`
}

export interface ExerciseSpec {
  question: string
  /** Relative tolerance in percent (0 = exact). */
  tolerance: number
  unit: string
  hint: string
}

const parseNumber = (text: string) => Number(text.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.'))

export function parseExercise(payload: string): ExerciseSpec | null {
  const fields: Record<string, string> = {}
  for (const line of payload.split(/\r?\n/)) {
    const match = line.match(/^\s*(\w+)\s*:\s*(.*)$/)
    if (match) fields[match[1].toLowerCase()] = match[2].trim()
  }
  if (!fields.pregunta) return null
  const tolerance = parseNumber(fields.tolerancia ?? '0')
  return {
    question: fields.pregunta,
    tolerance: Number.isFinite(tolerance) ? tolerance : 0,
    unit: fields.unidad ?? '',
    hint: fields.pista ?? '',
  }
}

/** True when the text is a number the server can grade (accepts a decimal comma and the − sign). */
export function isNumericAnswer(input: string) {
  return input.trim() !== '' && Number.isFinite(parseNumber(input))
}
