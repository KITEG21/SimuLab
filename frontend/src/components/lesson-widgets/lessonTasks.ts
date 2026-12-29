/**
 * Lesson tasks are the widgets a learner must solve before completing a lesson: numeric exercises and G-code
 * viewers with an `@objective`. The server sends each task block with a stable key (`id: t1` or `@id t2`) and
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

// "1,146" groups thousands; any other comma is a decimal separator ("3,6").
const parseNumber = (text: string) => {
  const normalized = text.trim().replace(/\s/g, '').replace('−', '-')
  return Number(/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(normalized) ? normalized.replace(/,/g, '') : normalized.replace(',', '.'))
}

export function parseExercise(payload: string): ExerciseSpec | null {
  const fields: Record<string, string> = {}
  for (const line of payload.split(/\r?\n/)) {
    const match = line.match(/^\s*(\w+)\s*:\s*(.*)$/)
    if (match) fields[match[1].toLowerCase()] = match[2].trim()
  }
  if (!fields.question) return null
  const tolerance = parseNumber(fields.tolerance ?? '0')
  return {
    question: fields.question,
    tolerance: Number.isFinite(tolerance) ? tolerance : 0,
    unit: fields.unit ?? '',
    hint: fields.hint ?? '',
  }
}

/** True when the text is a number the server can grade (accepts thousands separators, a decimal comma and the − sign). */
export function isNumericAnswer(input: string) {
  return input.trim() !== '' && Number.isFinite(parseNumber(input))
}
