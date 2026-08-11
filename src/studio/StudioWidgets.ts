import { Annotation, StateEffect, StateField, type Transaction } from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  WidgetType,
} from '@codemirror/view'
import { Pattern, pure, ref } from '@/strudel/core/index.mjs'
import { getWidgetID, registerWidgetType } from '@/strudel/transpiler/index.mjs'

export const STUDIO_WIDGET_TYPES = [
  '_pianoroll',
  '_punchcard',
  '_spiral',
  '_scope',
  '_spectrum',
  '_pitchwheel',
] as const

export interface StudioWidgetConfig {
  type: string
  from?: number
  to: number
  value?: string | number
  min?: number
  max?: number
  step?: number
  index?: number
  id?: string
}

export interface CanvasWidgetDimensions {
  width: number
  height: number
  pixelRatio: number
}

type WidgetOptions = Record<string, unknown>
type PatternWithVisualizers = Record<string, (...args: any[]) => any> & {
  tag(id: string): PatternWithVisualizers
}

const sliderValues = new Map<string, unknown>()
const widgetElements = new Map<string, HTMLElement>()
const widgetTypes = new Map<string, string>()
let studioWidgetDocument: Document | null = null
let clearAnalyserResource = (_id: string): void => undefined
let clearSpectrumResource = (_id: string): void => undefined

export function configureStudioWidgetCleanup(cleanup: {
  clearAnalyser(id: string): void
  clearSpectrumFrame(id: string): void
}): void {
  clearAnalyserResource = (id) => cleanup.clearAnalyser(id)
  clearSpectrumResource = (id) => cleanup.clearSpectrumFrame(id)
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function normalizeCanvasWidgetOptions(
  options: Partial<CanvasWidgetDimensions>,
  defaults: CanvasWidgetDimensions
): CanvasWidgetDimensions {
  return {
    width: clamp(finiteOr(options.width, defaults.width), 160, 1200),
    height: clamp(finiteOr(options.height, defaults.height), 48, 600),
    pixelRatio: clamp(finiteOr(options.pixelRatio, defaults.pixelRatio), 0.5, 3),
  }
}

export function setStudioWidgetDocument(ownerDocument: Document | null): void {
  studioWidgetDocument = ownerDocument
}

export function clearStudioWidgetElements(clearValues = true): void {
  for (const id of [...widgetElements.keys()]) disposeWidget(id)
  if (clearValues) sliderValues.clear()
  studioWidgetDocument = null
}

function disposeWidget(id: string): void {
  widgetElements.get(id)?.remove()
  const type = widgetTypes.get(id)
  if (type === '_scope' || type === '_spectrum') clearAnalyserResource(id)
  if (type === '_spectrum') clearSpectrumResource(id)
  widgetElements.delete(id)
  widgetTypes.delete(id)
}

export function slider(value: unknown): unknown {
  return pure(value)
}

export function sliderWithID(
  id: string,
  value: unknown,
  _min?: number,
  _max?: number,
  _step?: number
): unknown {
  sliderValues.set(id, value)
  return ref(() => sliderValues.get(id))
}

export function getStudioEvalScope(): Record<string, unknown> {
  return { slider, sliderWithID }
}

const setSliderWidgets = StateEffect.define<StudioWidgetConfig[]>()
const setBlockWidgets = StateEffect.define<StudioWidgetConfig[]>()
const sliderDocumentChange = Annotation.define<boolean>()

class SliderWidget extends WidgetType {
  private currentFrom: number
  private currentValue: string

  public constructor(
    private readonly config: StudioWidgetConfig,
    private readonly view: EditorView
  ) {
    super()
    this.currentFrom = config.from ?? 0
    this.currentValue = String(config.value ?? 0)
  }

  public eq(): boolean {
    return false
  }

  public updatePosition(from: number): void {
    this.currentFrom = from
  }

  public toDOM(): HTMLElement {
    const ownerDocument = this.view.dom.ownerDocument
    const wrapper = ownerDocument.createElement('span')
    wrapper.className = 'cm-slider'

    const input = ownerDocument.createElement('input')
    input.type = 'range'
    const initial = finiteOr(Number(this.currentValue), 0)
    const min = finiteOr(this.config.min, Math.min(0, initial))
    const configuredMax = finiteOr(this.config.max, Math.max(1, initial))
    const max = configuredMax > min ? configuredMax : min + 1
    const step = finiteOr(this.config.step, (max - min) / 1000)
    input.min = String(min)
    input.max = String(max)
    input.step = String(step > 0 ? step : (max - min) / 1000)
    input.value = String(initial)
    input.setAttribute('aria-label', `Strudel slider at character ${this.config.from ?? 0}`)

    wrapper.append(input)

    input.addEventListener('input', () => {
      const insert = input.value
      const to = this.currentFrom + this.currentValue.length
      this.view.dispatch({
        changes: { from: this.currentFrom, to, insert },
        annotations: sliderDocumentChange.of(true),
      })
      this.currentValue = insert
      sliderValues.set(`slider_${this.config.from ?? 0}`, Number(insert))
    })
    return wrapper
  }

  public ignoreEvent(): boolean {
    return true
  }
}

function createSliderDecorations(configs: StudioWidgetConfig[], view: EditorView): DecorationSet {
  const decorations = configs
    .filter(
      (config) =>
        config.type === 'slider' &&
        typeof config.from === 'number' &&
        config.from >= 0 &&
        config.from <= view.state.doc.length
    )
    .sort((a, b) => (a.from ?? 0) - (b.from ?? 0))
    .map((config) =>
      Decoration.widget({ widget: new SliderWidget(config, view), side: 0 }).range(config.from ?? 0)
    )
  return Decoration.set(decorations, true)
}

const sliderPlugin = ViewPlugin.fromClass(
  class {
    public decorations: DecorationSet = Decoration.none

    public update(update: { transactions: readonly Transaction[]; view: EditorView }): void {
      for (const transaction of update.transactions) {
        if (transaction.docChanged) {
          if (transaction.annotation(sliderDocumentChange) !== true) {
            this.decorations = Decoration.none
            continue
          }
          this.decorations = this.decorations.map(transaction.changes)
          const iterator = this.decorations.iter()
          while (iterator.value) {
            const widget = iterator.value.spec.widget
            if (widget instanceof SliderWidget) widget.updatePosition(iterator.from)
            iterator.next()
          }
        }
        for (const effect of transaction.effects) {
          if (effect.is(setSliderWidgets)) {
            this.decorations = createSliderDecorations(effect.value, update.view)
          }
        }
      }
    }
  },
  { decorations: (plugin) => plugin.decorations }
)

class BlockWidget extends WidgetType {
  public constructor(private readonly config: StudioWidgetConfig) {
    super()
  }

  public eq(other: BlockWidget): boolean {
    return getWidgetID(this.config) === getWidgetID(other.config)
  }

  public toDOM(view: EditorView): HTMLElement {
    const id = getWidgetID(this.config)
    const element = widgetElements.get(id)
    if (element) {
      if (element.ownerDocument !== view.dom.ownerDocument) {
        view.dom.ownerDocument.adoptNode(element)
      }
      return element
    }

    const fallback = view.dom.ownerDocument.createElement('div')
    fallback.className = 'strudel-inline-visualizer is-missing'
    fallback.textContent = `Visualizer ${this.config.type} is unavailable.`
    return fallback
  }

  public ignoreEvent(): boolean {
    return true
  }
}

function createBlockDecorations(
  configs: StudioWidgetConfig[],
  documentLength: number
): DecorationSet {
  const decorations = configs
    .filter(
      (config) =>
        STUDIO_WIDGET_TYPES.includes(config.type as (typeof STUDIO_WIDGET_TYPES)[number]) &&
        Number.isInteger(config.to) &&
        config.to >= 0 &&
        config.to <= documentLength
    )
    .sort((a, b) => a.to - b.to)
    .map((config) =>
      Decoration.widget({ widget: new BlockWidget(config), side: 0, block: true }).range(config.to)
    )
  return Decoration.set(decorations, true)
}

const blockWidgetField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(widgets, transaction) {
    widgets = widgets.map(transaction.changes)
    for (const effect of transaction.effects) {
      if (effect.is(setBlockWidgets)) {
        widgets = createBlockDecorations(effect.value, transaction.newDoc.length)
      }
    }
    return widgets
  },
  provide: (field) => EditorView.decorations.from(field),
})

export const studioWidgetExtension = [sliderPlugin, blockWidgetField]

export function updateStudioWidgets(view: EditorView, widgets: unknown): void {
  const configs = Array.isArray(widgets)
    ? widgets.filter(
        (widget): widget is StudioWidgetConfig =>
          typeof widget === 'object' &&
          widget !== null &&
          typeof (widget as StudioWidgetConfig).type === 'string'
      )
    : []
  const activeSliderIds = new Set(
    configs
      .filter((config) => config.type === 'slider' && typeof config.from === 'number')
      .map((config) => `slider_${config.from}`)
  )
  for (const id of sliderValues.keys()) {
    if (!activeSliderIds.has(id)) sliderValues.delete(id)
  }
  const activeWidgetIds = new Set(
    configs
      .filter((config) =>
        STUDIO_WIDGET_TYPES.includes(config.type as (typeof STUDIO_WIDGET_TYPES)[number])
      )
      .map((config) => getWidgetID(config))
  )
  for (const [id, element] of widgetElements) {
    if (!activeWidgetIds.has(id)) {
      element.remove()
      disposeWidget(id)
    }
  }

  view.dispatch({
    effects: [setSliderWidgets.of(configs), setBlockWidgets.of(configs)],
  })
}

export function clearStudioVisualizations(view?: EditorView): void {
  if (view) updateStudioWidgets(view, [])
  clearStudioWidgetElements()
}

function optionsRecord(value: unknown): WidgetOptions {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as WidgetOptions)
    : {}
}

function getCanvasWidget(
  id: string,
  rawOptions: WidgetOptions,
  defaults: CanvasWidgetDimensions,
  label: string
): HTMLCanvasElement {
  const ownerDocument = studioWidgetDocument ?? activeDocument
  const devicePixelRatio = ownerDocument.defaultView?.devicePixelRatio ?? defaults.pixelRatio
  const dimensions = normalizeCanvasWidgetOptions(
    {
      width: rawOptions.width as number,
      height: rawOptions.height as number,
      pixelRatio: rawOptions.pixelRatio as number,
    },
    { ...defaults, pixelRatio: devicePixelRatio }
  )
  const existing = widgetElements.get(id)
  const canvas =
    existing?.tagName === 'CANVAS'
      ? (existing as HTMLCanvasElement)
      : ownerDocument.createElement('canvas')
  canvas.id = id
  canvas.className = 'strudel-inline-visualizer'
  canvas.width = dimensions.width * dimensions.pixelRatio
  canvas.height = dimensions.height * dimensions.pixelRatio
  canvas.setCssProps({
    '--strudel-widget-width': `${dimensions.width}px`,
    '--strudel-widget-height': `${dimensions.height}px`,
  })
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', label)
  widgetElements.set(id, canvas)
  return canvas
}

function registerCanvasWidget(
  type: (typeof STUDIO_WIDGET_TYPES)[number],
  factory: (id: string, options: WidgetOptions, pattern: PatternWithVisualizers) => unknown
): void {
  registerWidgetType(type)
  ;(Pattern.prototype as PatternWithVisualizers)[type] = function (
    id: string,
    options: unknown = {}
  ) {
    widgetTypes.set(id, type)
    return factory(id, optionsRecord(options), this)
  }
}

registerCanvasWidget('_pianoroll', (id, options, pattern) => {
  const context = getCanvasWidget(
    id,
    options,
    { width: 500, height: 80, pixelRatio: 1 },
    'Inline piano-roll visualization'
  ).getContext('2d')
  return pattern.tag(id).pianoroll({ fold: 1, ...options, ctx: context, id })
})

registerCanvasWidget('_punchcard', (id, options, pattern) => {
  const context = getCanvasWidget(
    id,
    options,
    { width: 500, height: 80, pixelRatio: 1 },
    'Inline punchcard visualization'
  ).getContext('2d')
  return pattern.tag(id).punchcard({ fold: 1, ...options, ctx: context, id })
})

registerCanvasWidget('_spiral', (id, options, pattern) => {
  const size = clamp(finiteOr(options.size, 275), 160, 600)
  const visualOptions = { width: size, height: size, ...options, size: size / 5 }
  const context = getCanvasWidget(
    id,
    visualOptions,
    { width: size, height: size, pixelRatio: 1 },
    'Inline spiral visualization'
  ).getContext('2d')
  return pattern.tag(id).spiral({ ...visualOptions, ctx: context, id })
})

registerCanvasWidget('_scope', (id, options, pattern) => {
  const visualOptions = { width: 500, height: 80, pos: 0.5, scale: 1, ...options }
  const context = getCanvasWidget(
    id,
    visualOptions,
    { width: 500, height: 80, pixelRatio: 1 },
    'Inline oscilloscope visualization'
  ).getContext('2d')
  return pattern.tag(id).scope({ ...visualOptions, ctx: context, id })
})

registerCanvasWidget('_spectrum', (id, options, pattern) => {
  const size = clamp(finiteOr(options.size, 240), 160, 600)
  const visualOptions = { width: 500, height: size, ...options }
  const context = getCanvasWidget(
    id,
    visualOptions,
    { width: 500, height: size, pixelRatio: 1 },
    'Inline spectrum visualization'
  ).getContext('2d')
  return pattern.tag(id).spectrum({ ...visualOptions, ctx: context, id })
})

registerCanvasWidget('_pitchwheel', (id, options, pattern) => {
  const size = clamp(finiteOr(options.size, 240), 160, 600)
  const visualOptions = { width: size, height: size, ...options, size: size / 5 }
  const context = getCanvasWidget(
    id,
    visualOptions,
    { width: size, height: size, pixelRatio: 1 },
    'Inline pitch-wheel visualization'
  ).getContext('2d')
  return pattern.pitchwheel({ ...visualOptions, ctx: context, id })
})
