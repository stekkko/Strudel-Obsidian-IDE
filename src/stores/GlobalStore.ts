import { Strudel } from '@/entities/Strudel'
import { highlightMiniLocations, updateMiniLocations } from '@/editor/StrudelHighlight'
import { StrudelConfig } from '@/services/StrudelConfig'
import { StrudelRuntimeController, type StrudelReplLike } from '@/services/StrudelRuntimeController'
import { disposeDraw, Drawer, drawPianoroll } from '@/strudel/draw/index.mjs'
import {
  disposeStrudelEnvironment,
  initStrudel,
  panicAudio,
  prepareAudio,
  samples,
  suspendAudio,
} from '@/strudel/init.js'
import {
  clearStudioVisualizations,
  clearStudioWidgetElements,
  setStudioWidgetDocument,
  updateStudioWidgets,
} from '@/studio/StudioWidgets'
import { EditorView } from '@codemirror/view'
import { App, Editor, MarkdownView, WorkspaceLeaf } from 'obsidian'
import { ref } from 'vue'

export interface StudioSession {
  id: string
  getEditor(): EditorView | undefined
  onEvaluated(meta: Record<string, unknown> | undefined): void
  onStateChanged(state: Record<string, unknown>): void
  onStopped(): void
  onFrame(haps: unknown[], time: number, painters: unknown[]): void
}

interface RuntimeCallbacks {
  afterEval(options: { meta?: Record<string, unknown> }): void
  onToggle(started: boolean): void
  onUpdateState(state: Record<string, unknown>): void
}

export class GlobalStore {
  private static instance: GlobalStore
  private _app!: App
  private runtime: StrudelRuntimeController<RuntimeCallbacks> | null = null
  private studioSession: StudioSession | null = null
  private drawer: any = null

  public readonly strudelInitialized = ref(false)
  public readonly initialized = ref(false)
  public readonly strudelBlocks = ref<Strudel[]>([])
  public readonly currentBlock = ref<Strudel | null>(null)
  public readonly isPlaying = ref(false)

  public static getInstance(): GlobalStore {
    if (!GlobalStore.instance) {
      GlobalStore.instance = new GlobalStore()
    }
    return GlobalStore.instance
  }

  public get app(): App {
    return this._app
  }

  public get repl(): StrudelReplLike | null {
    return this.runtime?.currentRepl ?? null
  }

  public getActiveEditor(): EditorView | undefined {
    const activeLeaf = this.app.workspace
      .getLeavesOfType('markdown')
      .find(
        (leaf: WorkspaceLeaf) =>
          (leaf.view as MarkdownView).file?.path === this.currentBlock.value?.filePath
      )

    const view = activeLeaf?.view as MarkdownView | undefined
    if (activeLeaf && view?.editor) {
      return (view.editor as Editor & { cm: EditorView }).cm
    }
  }

  public async play(strudelBlock: Strudel): Promise<void> {
    this.deactivateTarget()
    this.currentBlock.value = strudelBlock
    await this.evaluate(strudelBlock.code)
  }

  public async playStudio(session: StudioSession, code: string): Promise<void> {
    this.deactivateTarget(session.id)
    this.studioSession = session
    setStudioWidgetDocument(session.getEditor()?.dom.ownerDocument ?? null)
    await this.evaluate(code)
  }

  public async playAt(position: number): Promise<void> {
    const currentFile = this.app.workspace.getActiveViewOfType(MarkdownView)?.file
    if (!currentFile) return

    const strudelBlock = this.strudelBlocks.value.find(
      (block) =>
        block.filePath === currentFile.path && position >= block.from && position <= block.to
    ) as Strudel | undefined
    if (strudelBlock) await this.play(strudelBlock)
  }

  public stop(): void {
    this.runtime?.stop()
    panicAudio()
    this.isPlaying.value = false
    this.clearPlaybackVisuals()
    this.currentBlock.value = null
  }

  public releaseStudio(sessionId: string): void {
    if (this.studioSession?.id !== sessionId) return
    this.stop()
    this.studioSession = null
    void suspendAudio()
  }

  public refreshSamples(): void {
    if (this.runtime?.isInitialized) {
      samples([...StrudelConfig.getInstance().samplesToPreload])
    }
  }

  public init(app: App): void {
    if (this.initialized.value) return
    this._app = app
    this.runtime = new StrudelRuntimeController<RuntimeCallbacks>(
      async (options) => {
        const repl = await initStrudel(options)
        this.drawer = this.createDrawer()
        return repl
      },
      (sources) => samples(sources),
      () => [...StrudelConfig.getInstance().samplesToPreload],
      {
        afterEval: (options) => this.handleAfterEval(options),
        onToggle: (started) => this.handleToggle(started),
        onUpdateState: (state) => this.handleRuntimeState(state),
      },
      {
        beforeEvaluate: prepareAudio,
        onCancelled: (reason) => (reason === 'destroyed' ? suspendAudio() : panicAudio()),
      }
    )
    this.initialized.value = true
  }

  public destroy(): void {
    if (!this.initialized.value) return

    this.runtime?.destroy()
    this.runtime = null
    this.drawer?.stop()
    this.drawer = null
    disposeDraw()
    panicAudio()
    void suspendAudio()
    void disposeStrudelEnvironment()
    this.deactivateTarget()
    clearStudioWidgetElements()
    this.isPlaying.value = false
    this.strudelInitialized.value = false
    this.strudelBlocks.value.splice(0, this.strudelBlocks.value.length)
    this.initialized.value = false
  }

  private async evaluate(code: string): Promise<void> {
    if (!this.runtime) throw new Error('Strudel store is not initialized')
    disposeDraw()
    await this.runtime.evaluate(code)
    this.strudelInitialized.value = true
  }

  private handleAfterEval(options: { meta?: Record<string, unknown> }): void {
    if (!this.runtime?.acceptsRuntimeCallbacks) return
    const locations = options.meta?.miniLocations
    const editor = this.currentBlock.value
      ? this.getActiveEditor()
      : this.studioSession?.getEditor()
    if (editor && Array.isArray(locations)) {
      updateMiniLocations(
        editor,
        locations as Array<[number, number]>,
        this.currentBlock.value?.codeFrom ?? 0
      )
    }
    this.studioSession?.onEvaluated(options.meta)

    const repl = this.repl
    if (this.drawer && repl?.scheduler) {
      this.drawer.setDrawTime([-2, 2])
      this.drawer.stop()
      this.drawer.start(repl.scheduler)
    }
  }

  private handleToggle(started: boolean): void {
    if (!this.runtime?.acceptsRuntimeCallbacks) return
    this.isPlaying.value = started
    if (started && this.repl?.scheduler) {
      this.drawer?.start(this.repl.scheduler)
      return
    }

    this.clearPlaybackVisuals()
    this.currentBlock.value = null
  }

  private clearPlaybackVisuals(): void {
    this.drawer?.stop()
    disposeDraw()
    this.clearAllHighlights()
    clearStudioVisualizations(this.studioSession?.getEditor())
    this.studioSession?.onStopped()
  }

  private clearBlockHighlights(): void {
    const editor = this.getActiveEditor()
    if (editor) updateMiniLocations(editor, [], 0)
  }

  private clearAllHighlights(): void {
    this.clearBlockHighlights()
    const studioEditor = this.studioSession?.getEditor()
    if (studioEditor) updateMiniLocations(studioEditor, [], 0)
  }

  private handleRuntimeState(state: Record<string, unknown>): void {
    if (!this.runtime?.acceptsRuntimeCallbacks) return
    if (state.error) {
      disposeDraw()
    }
    this.studioSession?.onStateChanged(state)
  }

  private deactivateTarget(preserveSessionId?: string): void {
    const switchingOwner =
      this.currentBlock.value !== null ||
      (this.studioSession !== null && this.studioSession.id !== preserveSessionId)
    if (switchingOwner) this.stop()
    this.drawer?.stop()
    this.clearAllHighlights()
    if (this.studioSession?.id !== preserveSessionId) this.studioSession?.onStopped()
    const studioEditor = this.studioSession?.getEditor()
    if (studioEditor) updateStudioWidgets(studioEditor, [])
    disposeDraw()
    clearStudioWidgetElements(switchingOwner)
    this.currentBlock.value = null
    this.studioSession = null
  }

  private createDrawer(): any {
    return new Drawer(
      (haps: any[], time: number, _: unknown, painters: unknown[]) => {
        const studioEditor = this.studioSession?.getEditor()
        if (studioEditor) {
          const activeHaps = haps.filter(
            (hap: any) => typeof hap.isActive === 'function' && hap.isActive(time)
          )
          highlightMiniLocations(studioEditor, time, activeHaps)
          this.studioSession?.onFrame(haps, time, painters)
          return
        }

        const editor = this.getActiveEditor()
        const block = this.currentBlock.value
        if (!editor || !block) return

        const currentFrame = haps.filter((hap: any) => hap.isActive(time))
        highlightMiniLocations(editor, time, currentFrame)

        if (block.drawContext) {
          const ownerDocument = block.drawContext.canvas.ownerDocument
          const rootStyles = ownerDocument.defaultView?.getComputedStyle(ownerDocument.body)
          drawPianoroll({
            haps,
            time,
            ctx: block.drawContext,
            drawTime: [-2, 2],
            fold: 1,
            playheadColor: rootStyles?.getPropertyValue('--text-accent').trim(),
            inactive: rootStyles?.getPropertyValue('--background-modifier-active-hover').trim(),
            active: rootStyles?.getPropertyValue('--text-accent').trim(),
            fillActive: true,
            strokeActive: false,
          })
        }
      },
      [-2, 2]
    )
  }
}
