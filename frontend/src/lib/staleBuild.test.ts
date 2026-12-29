import { describe, expect, it } from 'vitest'
import { isStaleChunkError } from './staleBuild'

describe('stale build detection', () => {
  it('recognises the errors browsers raise for chunks of a replaced release', () => {
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/SimulatorPage-H-SRtQCh.js'))).toBe(true)
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isStaleChunkError(new Error('error loading dynamically imported module'))).toBe(true)
  })

  it('ignores ordinary errors', () => {
    expect(isStaleChunkError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isStaleChunkError(null)).toBe(false)
  })
})
