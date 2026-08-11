import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completeFromList,
  type Completion,
} from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, indentOnInput, syntaxHighlighting } from '@codemirror/language'
import { EditorState, type Extension } from '@codemirror/state'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  type KeyBinding,
} from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import { highlightExtension } from '@/editor/StrudelHighlight'
import { intellijKotlinHighlightStyle } from '@/studio/IntellijKotlinTheme'
import { studioWidgetExtension } from '@/studio/StudioWidgets'

export interface StudioEditorActions {
  run(): void
  stop(): void
}

export interface StudioEditorOptions extends StudioEditorActions {
  parent: HTMLElement
  initialCode: string
  fontSize: number
  showLineNumbers: boolean
  lineWrapping: boolean
  onChange(code: string): void
}

export const STRUDEL_COMPLETION_LABELS = [
  'arrange',
  'bank',
  'cat',
  'chord',
  'compressor',
  'cutoff',
  'delay',
  'degradeBy',
  'every',
  'fast',
  'gain',
  'hpf',
  'jux',
  'layer',
  'lpf',
  'mini',
  'n',
  'note',
  'off',
  'pan',
  'pick',
  'room',
  'samples',
  'scale',
  'setcpm',
  'silence',
  'slow',
  'sometimes',
  'sound',
  'stack',
  'struct',
  'swingBy',
  'transpose',
  'voicing',
  'slider',
  '_pianoroll',
  '_pitchwheel',
  '_punchcard',
  '_scope',
  '_spectrum',
  '_spiral',
] as const

const strudelCompletions: Completion[] = STRUDEL_COMPLETION_LABELS.map((label) => ({
  label,
  type: label.startsWith('_') ? 'property' : 'function',
  detail: 'Strudel',
}))

export function shouldRecreateStudioEditor(clear: boolean, hasEditor: boolean): boolean {
  return clear || !hasEditor
}

export function createStudioKeybindings(actions: StudioEditorActions): KeyBinding[] {
  const run = () => {
    actions.run()
    return true
  }
  const stop = () => {
    actions.stop()
    return true
  }

  return [
    { key: 'Ctrl-Enter', run },
    { key: 'Alt-Enter', run },
    { key: 'Ctrl-.', run: stop },
    { key: 'Alt-.', run: stop },
  ]
}

export class StudioEditor {
  public readonly view: EditorView
  private applyingExternalValue = false

  public constructor(options: StudioEditorOptions) {
    const extensions: Extension[] = [
      history(),
      drawSelection(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion({
        override: [completeFromList(strudelCompletions)],
        closeOnBlur: false,
      }),
      javascript(),
      syntaxHighlighting(intellijKotlinHighlightStyle),
      highlightActiveLine(),
      EditorView.contentAttributes.of({
        'aria-label': 'Strudel code editor',
        'aria-multiline': 'true',
      }),
      keymap.of([
        ...createStudioKeybindings(options),
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !this.applyingExternalValue) {
          options.onChange(update.state.doc.toString())
        }
      }),
      EditorView.theme({
        '&': {
          height: '100%',
          fontSize: `${options.fontSize}px`,
          backgroundColor: 'var(--background-primary)',
          color: 'var(--text-normal)',
        },
        '.cm-scroller': {
          fontFamily: 'var(--font-monospace)',
          overflow: 'auto',
        },
        '.cm-content': {
          caretColor: 'var(--text-accent)',
          padding: 'var(--size-4-3) 0',
        },
        '.cm-cursor, .cm-dropCursor': {
          borderLeftColor: 'var(--text-accent)',
        },
        '.cm-gutters': {
          backgroundColor: 'var(--background-secondary)',
          color: 'var(--text-muted)',
          borderRight: '1px solid var(--background-modifier-border)',
        },
        '.cm-activeLine, .cm-activeLineGutter': {
          backgroundColor: 'var(--background-primary-alt)',
        },
      }),
      highlightExtension,
      studioWidgetExtension,
    ]

    if (options.showLineNumbers) {
      extensions.push(lineNumbers(), highlightActiveLineGutter())
    }
    if (options.lineWrapping) {
      extensions.push(EditorView.lineWrapping)
    }

    this.view = new EditorView({
      parent: options.parent,
      state: EditorState.create({ doc: options.initialCode, extensions }),
    })
  }

  public getValue(): string {
    return this.view.state.doc.toString()
  }

  public setValue(code: string): void {
    if (code === this.getValue()) return
    this.applyingExternalValue = true
    try {
      this.view.dispatch({
        changes: { from: 0, to: this.view.state.doc.length, insert: code },
      })
    } finally {
      this.applyingExternalValue = false
    }
  }

  public focus(): void {
    this.view.focus()
  }

  public destroy(): void {
    this.view.destroy()
  }
}
