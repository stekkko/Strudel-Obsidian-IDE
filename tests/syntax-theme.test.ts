import { tags } from '@lezer/highlight'
import { describe, expect, it } from 'vitest'
import { intellijKotlinHighlightStyle } from '../src/studio/IntellijKotlinTheme'

function styleFor(tag: (typeof tags)[keyof typeof tags]): Record<string, unknown> | undefined {
  return intellijKotlinHighlightStyle.specs.find((spec) => {
    const specTags = Array.isArray(spec.tag) ? spec.tag : [spec.tag]
    return specTags.includes(tag as never)
  })
}

describe('IntelliJ Kotlin syntax theme', () => {
  it('assigns distinct semantic colors to core Strudel token groups', () => {
    const colors = [
      styleFor(tags.keyword)?.color,
      styleFor(tags.string)?.color,
      styleFor(tags.number)?.color,
      styleFor(tags.comment)?.color,
      styleFor(tags.function(tags.variableName))?.color,
    ]

    expect(colors).toEqual([
      'var(--strudel-syntax-keyword)',
      'var(--strudel-syntax-string)',
      'var(--strudel-syntax-number)',
      'var(--strudel-syntax-comment)',
      'var(--strudel-syntax-function)',
    ])
    expect(new Set(colors).size).toBe(colors.length)
    expect(styleFor(tags.comment)?.fontStyle).toBe('italic')
  })

  it('keeps invalid syntax visibly distinct', () => {
    expect(styleFor(tags.invalid)).toMatchObject({
      color: 'var(--strudel-syntax-invalid)',
      textDecoration: 'underline wavy',
    })
  })
})
