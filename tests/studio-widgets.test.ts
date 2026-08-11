import { describe, expect, it, vi } from 'vitest'
import {
  STUDIO_WIDGET_TYPES,
  clearStudioVisualizations,
  normalizeCanvasWidgetOptions,
} from '../src/studio/StudioWidgets'
import { transpiler } from '../src/strudel/transpiler/transpiler.mjs'

describe('Studio widgets', () => {
  it('registers the six inline visualization methods supported by Strudel REPL', () => {
    expect(STUDIO_WIDGET_TYPES).toEqual([
      '_pianoroll',
      '_punchcard',
      '_spiral',
      '_scope',
      '_spectrum',
      '_pitchwheel',
    ])
  })

  it('clamps hostile canvas dimensions and pixel ratios', () => {
    expect(
      normalizeCanvasWidgetOptions(
        { width: Number.POSITIVE_INFINITY, height: -5, pixelRatio: 99 },
        { width: 500, height: 60, pixelRatio: 2 }
      )
    ).toEqual({ width: 500, height: 48, pixelRatio: 3 })
  })

  it('preserves valid fractional dimensions', () => {
    expect(
      normalizeCanvasWidgetOptions(
        { width: 640.5, height: 120, pixelRatio: 1.5 },
        { width: 500, height: 60, pixelRatio: 1 }
      )
    ).toEqual({ width: 640.5, height: 120, pixelRatio: 1.5 })
  })

  it('emits slider and inline-widget metadata with stable Studio ids', () => {
    const methods = STUDIO_WIDGET_TYPES.map((type) => `.${type}()`).join('')
    const result = transpiler(
      `sound("bd").gain(slider(.5, 0, 1, .1))${methods}`,
      { id: 'studio-test' }
    )

    expect(result.output).toContain('sliderWithID')
    expect(
      result.widgets.map((widget: { type: string }) => widget.type).sort()
    ).toEqual(['slider', ...STUDIO_WIDGET_TYPES].sort())
    expect(
      result.widgets
        .filter((widget: { type: string }) => widget.type !== 'slider')
        .every((widget: { id: string }) => widget.id === 'studio-test')
    ).toBe(true)
  })

  it('uses the full source span for signed slider literals', () => {
    const result = transpiler('sound("bd").gain(slider(-.5, -1, 1, .05))', {
      id: 'signed-slider',
    })

    expect(result.widgets).toContainEqual(
      expect.objectContaining({ value: '-.5', min: -1, max: 1, step: 0.05 })
    )
  })

  it('does not create a source-editing widget for a dynamic slider expression', () => {
    const result = transpiler('sound("bd").gain(slider(1 / 2))', {
      id: 'dynamic-slider',
    })

    expect(result.output).toContain('sliderWithID')
    expect(result.widgets).toEqual([])
  })

  it('removes slider and inline-visualizer decorations when playback stops', () => {
    const dispatch = vi.fn()

    clearStudioVisualizations({ dispatch } as never)

    expect(dispatch).toHaveBeenCalledOnce()
    const effects = dispatch.mock.calls[0][0].effects
    expect(effects.map((effect: { value: unknown }) => effect.value)).toEqual([[], []])
  })
})
