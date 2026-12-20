import { describe, expect, it } from 'vitest'
import { isChunkLoadError } from './reload.ts'

describe('isChunkLoadError', () => {
  it('recognises the messages of Safari, Chrome and Firefox', () => {
    for (const message of [
      "'text/html' is not a valid JavaScript MIME type for module script 'https://wie-viel-steht.vercel.app/assets/MatchPage-BukRXV4M.js'.",
      'Importing a module script failed.',
      'Failed to fetch dynamically imported module: https://wie-viel-steht.vercel.app/assets/MatchPage-x.js',
      'error loading dynamically imported module: https://wie-viel-steht.vercel.app/assets/MatchPage-x.js',
    ]) {
      expect(isChunkLoadError(new TypeError(message))).toBe(true)
    }
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
  })
})
