import { describe, expect, it, vi } from 'vitest'
import {
  createStudioKeybindings,
  shouldRecreateStudioEditor,
  STRUDEL_COMPLETION_LABELS,
} from '../src/studio/StudioEditor'

describe('createStudioKeybindings', () => {
  it('maps both Ctrl/Alt+Enter to run and Ctrl/Alt+. to stop', () => {
    const run = vi.fn()
    const stop = vi.fn()
    const bindings = createStudioKeybindings({ run, stop })

    for (const key of ['Ctrl-Enter', 'Alt-Enter']) {
      expect(bindings.find((binding) => binding.key === key)?.run({} as never)).toBe(true)
    }
    for (const key of ['Ctrl-.', 'Alt-.']) {
      expect(bindings.find((binding) => binding.key === key)?.run({} as never)).toBe(true)
    }

    expect(run).toHaveBeenCalledTimes(2)
    expect(stop).toHaveBeenCalledTimes(2)
  })

  it('offers core Strudel functions and all inline visualizers', () => {
    expect(STRUDEL_COMPLETION_LABELS).toEqual(
      expect.arrayContaining([
        'sound',
        'note',
        'stack',
        'slider',
        '_pianoroll',
        '_punchcard',
        '_spiral',
        '_scope',
        '_spectrum',
        '_pitchwheel',
      ])
    )
  })

  it('recreates the editor when a TextFileView switch clears the current instance', () => {
    expect(shouldRecreateStudioEditor(true, false)).toBe(true)
    expect(shouldRecreateStudioEditor(true, true)).toBe(true)
    expect(shouldRecreateStudioEditor(false, false)).toBe(true)
    expect(shouldRecreateStudioEditor(false, true)).toBe(false)
  })
})
