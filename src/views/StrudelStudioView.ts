import { GlobalStore, type StudioSession } from '@/stores/GlobalStore'
import { StrudelConfig } from '@/services/StrudelConfig'
import { drawPianoroll } from '@/strudel/draw/index.mjs'
import { shouldRecreateStudioEditor, StudioEditor } from '@/studio/StudioEditor'
import { STRUDEL_EXAMPLES } from '@/studio/examples'
import { updateStudioWidgets } from '@/studio/StudioWidgets'
import { setIcon, TextFileView, type WorkspaceLeaf } from 'obsidian'

export const STRUDEL_STUDIO_VIEW_TYPE = 'strudel-studio'

export interface StrudelStudioViewActions {
  createTune(): Promise<unknown>
}

function formatRuntimeError(error: unknown): string {
  if (error instanceof Error) return error.stack || error.message
  if (typeof error === 'string') return error
  if (
    typeof error === 'number' ||
    typeof error === 'boolean' ||
    typeof error === 'bigint' ||
    typeof error === 'symbol'
  ) {
    return String(error)
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = Reflect.get(error, 'message')
    if (typeof message === 'string') return message
  }
  if (error === null) return 'Unknown Strudel error (null)'
  if (error === undefined) return 'Unknown Strudel error'
  try {
    return JSON.stringify(error) || 'Unknown Strudel error'
  } catch {
    return 'Unknown Strudel error'
  }
}

export class StrudelStudioView extends TextFileView implements StudioSession {
  public readonly id = `strudel-studio-${Date.now()}-${Math.random().toString(36).slice(2)}`
  private editor: StudioEditor | null = null
  private statusEl: HTMLElement | null = null
  private errorEl: HTMLElement | null = null
  private feedbackEl: HTMLElement | null = null
  private canvas: HTMLCanvasElement | null = null
  private visualizationsActive = false

  public constructor(
    leaf: WorkspaceLeaf,
    private readonly actions: StrudelStudioViewActions
  ) {
    super(leaf)
  }

  public getViewType(): string {
    return STRUDEL_STUDIO_VIEW_TYPE
  }

  public getDisplayText(): string {
    return this.file?.basename ?? 'Strudel Studio'
  }

  public getIcon(): string {
    return 'audio-waveform'
  }

  public async onOpen(): Promise<void> {
    await super.onOpen()
    this.renderStudio()
  }

  public async onClose(): Promise<void> {
    GlobalStore.getInstance().releaseStudio(this.id)
    this.editor?.destroy()
    this.editor = null
    this.contentEl.empty()
    await super.onClose()
  }

  public getViewData(): string {
    return this.editor?.getValue() ?? this.data ?? ''
  }

  public setViewData(data: string, clear: boolean): void {
    this.data = data
    if (shouldRecreateStudioEditor(clear, this.editor !== null)) {
      GlobalStore.getInstance().releaseStudio(this.id)
      this.renderStudio()
      return
    }
    this.editor?.setValue(data)
  }

  public clear(): void {
    GlobalStore.getInstance().releaseStudio(this.id)
    this.editor?.destroy()
    this.editor = null
    this.data = ''
    this.statusEl = null
    this.errorEl = null
    this.feedbackEl = null
    this.canvas = null
    this.visualizationsActive = false
    this.contentEl.empty()
  }

  public getEditor() {
    return this.editor?.view
  }

  public onEvaluated(meta: Record<string, unknown> | undefined): void {
    if (this.editor) updateStudioWidgets(this.editor.view, meta?.widgets)
    this.visualizationsActive = true
    this.updateFeedbackVisibility()
    this.setStatus('Playing', 'is-playing')
  }

  public onStateChanged(state: Record<string, unknown>): void {
    const error = state.error
    if (error) {
      this.showError(error)
      this.setStatus('Error', 'is-error')
      return
    }

    this.hideError()
    if (state.pending) {
      this.setStatus('Evaluating…', 'is-pending')
    } else if (state.started) {
      this.setStatus('Playing', 'is-playing')
    } else {
      this.setStatus('Ready')
    }
  }

  public onStopped(): void {
    this.visualizationsActive = false
    this.clearFeedbackCanvas()
    this.updateFeedbackVisibility()
    this.setStatus('Stopped')
  }

  public onFrame(haps: unknown[], time: number, painters: unknown[]): void {
    this.visualizationsActive = true
    this.updateFeedbackVisibility()
    const context = this.prepareCanvas()
    if (!context) return

    try {
      if (painters.length > 0) {
        context.clearRect(0, 0, context.canvas.width, context.canvas.height)
        for (const painter of painters) {
          if (typeof painter === 'function') painter(context, time, haps, [-2, 2])
        }
        return
      }

      const styles = context.canvas.ownerDocument.defaultView?.getComputedStyle(
        context.canvas.ownerDocument.body
      )
      drawPianoroll({
        haps,
        time,
        ctx: context,
        drawTime: [-2, 2],
        fold: 1,
        labels: true,
        playheadColor: styles?.getPropertyValue('--text-accent').trim(),
        inactive: styles?.getPropertyValue('--background-modifier-active-hover').trim(),
        active: styles?.getPropertyValue('--text-accent').trim(),
        fillActive: true,
        strokeActive: false,
      })
    } catch (error) {
      this.showError(error)
    }
  }

  private renderStudio(): void {
    this.editor?.destroy()
    this.editor = null
    this.statusEl = null
    this.errorEl = null
    this.feedbackEl = null
    this.canvas = null
    this.visualizationsActive = false
    this.contentEl.empty()
    this.contentEl.addClass('strudel-studio-view')

    const toolbar = this.contentEl.createDiv({ cls: 'strudel-studio-toolbar' })
    this.createToolbarButton(toolbar, 'play', 'Run (Ctrl/Alt+Enter)', () => void this.run())
    this.createToolbarButton(toolbar, 'square', 'Stop (Ctrl/Alt+.)', () => this.stop())
    this.createToolbarButton(toolbar, 'save', 'Save tune', () => void this.saveTune())
    this.createToolbarButton(
      toolbar,
      'file-plus-2',
      'New tune',
      () => void this.actions.createTune()
    )

    const examples = toolbar.createEl('select', {
      cls: 'strudel-studio-examples dropdown',
      attr: { 'aria-label': 'Load a Strudel example' },
    })
    examples.createEl('option', { text: 'Examples…', attr: { value: '' } })
    STRUDEL_EXAMPLES.forEach((example, index) => {
      examples.createEl('option', { text: example.name, attr: { value: String(index) } })
    })
    examples.addEventListener('change', () => {
      const example = STRUDEL_EXAMPLES[Number(examples.value)]
      if (example) {
        this.editor?.setValue(example.code)
        this.data = example.code
        this.requestSave()
        this.setStatus(`Loaded “${example.name}”`)
        this.editor?.focus()
      }
      examples.value = ''
    })

    this.statusEl = toolbar.createDiv({
      cls: 'strudel-studio-status',
      text: 'Ready',
      attr: { role: 'status', 'aria-live': 'polite' },
    })

    const editorHost = this.contentEl.createDiv({ cls: 'strudel-studio-editor' })
    const config = StrudelConfig.getInstance()
    this.editor = new StudioEditor({
      parent: editorHost,
      initialCode: this.data ?? '',
      fontSize: config.editorFontSize,
      showLineNumbers: config.showLineNumbers,
      lineWrapping: config.lineWrapping,
      run: () => void this.run(),
      stop: () => this.stop(),
      onChange: (code) => {
        this.data = code
        this.requestSave()
      },
    })

    const feedback = this.contentEl.createDiv({
      cls: 'strudel-studio-feedback',
      attr: { hidden: '' },
    })
    this.feedbackEl = feedback
    feedback.createDiv({ cls: 'strudel-studio-feedback-label', text: 'Pattern' })
    this.canvas = feedback.createEl('canvas', {
      cls: 'strudel-studio-canvas',
      text: 'Live pattern visualization',
      attr: { role: 'img', 'aria-label': 'Live pattern visualization' },
    })
    this.errorEl = feedback.createEl('pre', {
      cls: 'strudel-studio-error',
      attr: { role: 'alert', hidden: '' },
    })
  }

  private createToolbarButton(
    parent: HTMLElement,
    icon: string,
    label: string,
    action: () => void
  ): HTMLButtonElement {
    const button = parent.createEl('button', {
      cls: 'clickable-icon strudel-studio-button',
      attr: { type: 'button', 'aria-label': label, title: label },
    })
    setIcon(button, icon)
    button.addEventListener('click', action)
    return button
  }

  private async run(): Promise<void> {
    const code = this.getViewData()
    if (!code.trim()) {
      this.showError(new Error('Add a Strudel pattern before running the tune.'))
      this.setStatus('Nothing to run', 'is-error')
      return
    }

    this.hideError()
    this.setStatus('Starting…', 'is-pending')
    try {
      await GlobalStore.getInstance().playStudio(this, code)
    } catch (error) {
      this.showError(error)
      this.setStatus('Error', 'is-error')
    }
  }

  private stop(): void {
    GlobalStore.getInstance().stop()
    this.setStatus('Stopped')
  }

  private async saveTune(): Promise<void> {
    try {
      await this.save()
      this.setStatus('Saved')
    } catch (error) {
      this.showError(error)
      this.setStatus('Save failed', 'is-error')
    }
  }

  private setStatus(text: string, stateClass?: string): void {
    if (!this.statusEl) return
    this.statusEl.setText(text)
    this.statusEl.className = 'strudel-studio-status'
    if (stateClass) this.statusEl.addClass(stateClass)
  }

  private showError(error: unknown): void {
    if (!this.errorEl) return
    this.errorEl.setText(formatRuntimeError(error))
    this.errorEl.removeAttribute('hidden')
    this.updateFeedbackVisibility()
  }

  private hideError(): void {
    if (!this.errorEl) return
    this.errorEl.setText('')
    this.errorEl.setAttribute('hidden', '')
    this.updateFeedbackVisibility()
  }

  private updateFeedbackVisibility(): void {
    if (!this.feedbackEl) return
    const hasError = this.errorEl?.hasAttribute('hidden') === false
    if (this.visualizationsActive || hasError) {
      this.feedbackEl.removeAttribute('hidden')
    } else {
      this.feedbackEl.setAttribute('hidden', '')
    }
  }

  private clearFeedbackCanvas(): void {
    const context = this.canvas?.getContext('2d')
    if (context) context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  }

  private prepareCanvas(): CanvasRenderingContext2D | null {
    if (!this.canvas) return null
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const scale = this.canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1
    const width = Math.max(1, Math.floor(rect.width * scale))
    const height = Math.max(1, Math.floor(rect.height * scale))
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
    }
    const context = this.canvas.getContext('2d')
    return context
  }
}
