import { describe, expect, it } from 'vitest'
import {
  createUniqueTunePath,
  extractStrudelSource,
} from '../src/services/TuneFiles'

describe('extractStrudelSource', () => {
  it('uses a non-empty selection byte-for-byte before inspecting fences', () => {
    const markdown = 'before\n  sound("bd")  \nafter'
    const from = markdown.indexOf('  sound')
    const to = markdown.indexOf('\nafter')

    expect(extractStrudelSource(markdown, { selection: { from, to }, caret: 0 })).toBe(
      '  sound("bd")  '
    )
  })

  it('extracts the block at the caret and respects the opening fence length', () => {
    const markdown = [
      'before',
      '````strudel',
      'sound("bd")',
      '```',
      '.gain(.8)',
      '````',
      'after',
    ].join('\n')

    expect(
      extractStrudelSource(markdown, { caret: markdown.indexOf('.gain') })
    ).toBe('sound("bd")\n```\n.gain(.8)')
  })

  it('unwraps a selected complete strudel fence', () => {
    const selected = '~~~strudel\nnote("c3")\n~~~'
    expect(
      extractStrudelSource(selected, {
        selection: { from: 0, to: selected.length },
        caret: 0,
      })
    ).toBe('note("c3")')
  })

  it('returns null outside a strudel fence', () => {
    expect(extractStrudelSource('plain markdown', { caret: 3 })).toBeNull()
  })
})

describe('createUniqueTunePath', () => {
  it('sanitizes a note name and increments without overwriting', () => {
    const existing = new Set(['Strudel/My Groove.strudel', 'Strudel/My Groove 2.strudel'])
    expect(
      createUniqueTunePath('Strudel', 'My: Groove?', (path) => existing.has(path))
    ).toBe('Strudel/My Groove 3.strudel')
  })
})
