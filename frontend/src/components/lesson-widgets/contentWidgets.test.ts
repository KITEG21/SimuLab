import { describe, expect, it } from 'vitest'
import { findSimulator } from '../../simulators/registry'
import { diagrams } from './diagramCatalog'

// Every lesson in content/, read at test time: authors can only use widgets the frontend knows how to render.
const lessons = import.meta.glob('../../../../content/paths/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

function widgetPayloads(kind: string) {
  const found: { file: string; payload: string }[] = []
  for (const [file, text] of Object.entries(lessons)) {
    for (const match of text.matchAll(/```widget\r?\n([\s\S]*?)```/g)) {
      const [name, ...rest] = match[1].trim().split(/\r?\n/)
      if (name.trim() === kind) found.push({ file, payload: rest.join('\n').trim() })
    }
  }
  return found
}

describe('widgets del contenido', () => {
  it('lee las lecciones de content/', () => {
    expect(Object.keys(lessons).length).toBeGreaterThan(30)
  })

  it('cada diagrama citado existe', () => {
    const used = widgetPayloads('diagram')
    expect(used.length).toBeGreaterThan(10)
    for (const { file, payload } of used) expect(diagrams[payload], `${file}: ${payload}`).toBeDefined()
  })

  it('cada simulador citado existe y tiene motor en el navegador', () => {
    for (const { file, payload } of widgetPayloads('simulator')) {
      expect(findSimulator(payload)?.component, `${file}: ${payload}`).toBeDefined()
    }
  })
})
