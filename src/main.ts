import {
  App,
  Editor,
  FuzzySuggestModal,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  TFolder,
  normalizePath,
} from 'obsidian'
import './styles.css'
import { GlobalStore } from './stores/GlobalStore'
import { createApp, App as VueApp } from 'vue'
import { createPinia } from 'pinia'
import VueEntry from './App.vue'
import { parseStrudelSettings, StrudelConfig } from './services/StrudelConfig'
import { strudelEditorExtension } from './editor/StrudelPlugin'
import { highlightExtension } from './editor/StrudelHighlight'

import './editor/SyntaxHighlighting.js'
import { createStrudelBlock } from './commands/createStrudelBlock'
import { STRUDEL_STUDIO_VIEW_TYPE, StrudelStudioView } from './views/StrudelStudioView'
import { createUniqueTunePath, extractStrudelSource } from './services/TuneFiles'

class StrudelTuneSuggestModal extends FuzzySuggestModal<TFile> {
  public getItems(): TFile[] {
    return this.app.vault
      .getFiles()
      .filter((file) => file.extension.toLowerCase() === 'strudel')
      .sort((a, b) => a.path.localeCompare(b.path))
  }

  public getItemText(file: TFile): string {
    return file.path
  }

  public onChooseItem(file: TFile): void {
    void this.app.workspace.getLeaf('tab').openFile(file)
  }
}

export default class StrudelPlugin extends Plugin {
  strudelConfig: StrudelConfig

  private vueApp: VueApp | null = null
  private vueRoot: HTMLElement | null = null
  private settingsSaveQueue: Promise<void> = Promise.resolve()

  initializeVue() {
    const rootContainer = activeDocument.createElement('div')
    rootContainer.id = 'strudel-vue-root'
    activeDocument.body.appendChild(rootContainer)
    this.vueRoot = rootContainer

    this.vueApp = createApp(VueEntry)
    this.vueApp.use(createPinia())
    this.vueApp.mount(rootContainer)
  }

  getVueApp(): VueApp {
    return this.vueApp
  }

  async onload() {
    await this.loadSettings()

    GlobalStore.getInstance().init(this.app)

    this.addSettingTab(new StrudelSettingTab(this.app, this))

    this.registerView(
      STRUDEL_STUDIO_VIEW_TYPE,
      (leaf) => new StrudelStudioView(leaf, { createTune: () => this.createTune() })
    )
    this.registerExtensions(['strudel'], STRUDEL_STUDIO_VIEW_TYPE)

    this.addRibbonIcon('audio-waveform', 'Open Strudel tune', () => {
      this.openTune()
    })

    this.initializeVue()

    this.registerEditorExtension(strudelEditorExtension)
    this.registerEditorExtension(highlightExtension)

    this.addCommand({
      id: 'play',
      name: 'Play strudel block at caret',
      editorCallback: (editor: Editor) => {
        const cursor = editor.getCursor()

        void GlobalStore.getInstance().playAt(editor.posToOffset(cursor))
      },
    })

    this.addCommand({
      id: 'stop',
      name: 'Stop playback',
      callback: () => {
        GlobalStore.getInstance().stop()
      },
    })

    this.addCommand({
      id: 'create-strudel-block',
      name: 'Create new Strudel block',
      editorCallback: (editor: Editor) => {
        createStrudelBlock(editor)
      },
    })

    this.addCommand({
      id: 'create-strudel-tune',
      name: 'Create new tune',
      callback: () => {
        void this.createTune()
      },
    })

    this.addCommand({
      id: 'open-strudel-tune',
      name: 'Open tune',
      callback: () => this.openTune(),
    })

    this.addCommand({
      id: 'open-selection-or-block-in-studio',
      name: 'Open selection or block in studio',
      editorCallback: (editor: Editor, view: MarkdownView) => {
        void this.importFromEditor(editor, view)
      },
    })
  }

  onunload() {
    GlobalStore.getInstance().destroy()
    if (this.vueApp) {
      this.vueApp.unmount()
      this.vueRoot?.remove()
      this.vueRoot = null
      this.vueApp = null
    }
  }

  async loadSettings() {
    const data = await this.loadData()
    StrudelConfig.getInstance().applySettings(data)
  }

  async saveSettings() {
    const config = StrudelConfig.getInstance()
    const snapshot = parseStrudelSettings(config.toDTO())
    config.applySettings(snapshot)
    this.settingsSaveQueue = this.settingsSaveQueue
      .catch((): void => undefined)
      .then(() => this.saveData(snapshot))
    await this.settingsSaveQueue
  }

  async createTune(initialCode = '', requestedName = 'Untitled'): Promise<TFile | null> {
    try {
      const folder = normalizePath(
        parseStrudelSettings(StrudelConfig.getInstance().toDTO()).studioFolder
      )
      await this.ensureFolder(folder)

      const path = createUniqueTunePath(folder, requestedName, (candidate) =>
        Boolean(this.app.vault.getAbstractFileByPath(candidate))
      )

      const file = await this.app.vault.create(path, initialCode)
      await this.app.workspace.getLeaf('tab').openFile(file)
      return file
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      new Notice(`Could not create Strudel tune: ${message}`)
      return null
    }
  }

  private openTune(): void {
    const tunes = this.app.vault
      .getFiles()
      .filter((file) => file.extension.toLowerCase() === 'strudel')
    if (tunes.length === 0) {
      new Notice('No Strudel tunes yet. Creating your first tune.')
      void this.createTune()
      return
    }

    const modal = new StrudelTuneSuggestModal(this.app)
    modal.setPlaceholder('Choose a .strudel tune…')
    modal.open()
  }

  private async importFromEditor(editor: Editor, view: MarkdownView): Promise<void> {
    const markdown = editor.getValue()
    const selectionFrom = editor.posToOffset(editor.getCursor('from'))
    const selectionTo = editor.posToOffset(editor.getCursor('to'))
    const caret = editor.posToOffset(editor.getCursor())
    const source = extractStrudelSource(markdown, {
      caret,
      selection: selectionTo > selectionFrom ? { from: selectionFrom, to: selectionTo } : undefined,
    })

    if (source === null) {
      new Notice('Select Strudel code or place the caret inside a fenced strudel block.')
      return
    }
    if (!source.trim()) {
      new Notice('The selected Strudel source is empty.')
      return
    }

    await this.createTune(source, view.file?.basename ?? 'Imported tune')
  }

  private async ensureFolder(path: string): Promise<void> {
    let current = ''
    for (const segment of path.split('/').filter(Boolean)) {
      current = current ? `${current}/${segment}` : segment
      const existing = this.app.vault.getAbstractFileByPath(current)
      if (existing && !(existing instanceof TFolder)) {
        throw new Error(`“${current}” is a file, not a folder.`)
      }
      if (!existing) await this.app.vault.createFolder(current)
    }
  }
}

class StrudelSettingTab extends PluginSettingTab {
  plugin: StrudelPlugin

  constructor(app: App, plugin: StrudelPlugin) {
    super(app, plugin)
    this.plugin = plugin
  }

  display(): void {
    const { containerEl } = this

    containerEl.empty()

    new Setting(containerEl).setName('Studio').setHeading()

    new Setting(containerEl)
      .setName('Tune folder')
      .setDesc('Vault-relative folder used for new .strudel files.')
      .addText((text) =>
        text
          .setPlaceholder('Strudel')
          .setValue(StrudelConfig.getInstance().studioFolder)
          .onChange(async (value) => {
            StrudelConfig.getInstance().studioFolder = value
            await this.plugin.saveSettings()
          })
      )

    new Setting(containerEl)
      .setName('Editor font size')
      .setDesc('Font size in pixels for newly opened studio views.')
      .addSlider((slider) =>
        slider
          .setLimits(12, 32, 1)
          .setDynamicTooltip()
          .setValue(StrudelConfig.getInstance().editorFontSize)
          .onChange(async (value) => {
            StrudelConfig.getInstance().editorFontSize = value
            await this.plugin.saveSettings()
          })
      )

    new Setting(containerEl)
      .setName('Show line numbers')
      .setDesc('Show a gutter with line numbers in newly opened studio views.')
      .addToggle((toggle) =>
        toggle.setValue(StrudelConfig.getInstance().showLineNumbers).onChange(async (value) => {
          StrudelConfig.getInstance().showLineNumbers = value
          await this.plugin.saveSettings()
        })
      )

    new Setting(containerEl)
      .setName('Wrap long lines')
      .setDesc('Wrap long code lines in newly opened studio views.')
      .addToggle((toggle) =>
        toggle.setValue(StrudelConfig.getInstance().lineWrapping).onChange(async (value) => {
          StrudelConfig.getInstance().lineWrapping = value
          await this.plugin.saveSettings()
        })
      )

    new Setting(containerEl).setName('Samples and cache').setHeading()

    new Setting(containerEl)
      .setName('Sounds cache directory')
      .setDesc('Directory where Strudel will store cached sounds.')
      .addText((text) =>
        text
          .setPlaceholder('Enter directory path')
          .setValue(StrudelConfig.getInstance().cacheDir ?? '')
          .onChange(async (value) => {
            StrudelConfig.getInstance().cacheDir = value
            await this.plugin.saveSettings()
          })
      )

    new Setting(containerEl)
      .setName('Save to cache')
      .setDesc(
        'Enable or disable saving generated sounds to the cache. If disabled, the cache folder will still be used to load existing sounds.'
      )
      .addToggle((toggle) =>
        toggle.setValue(StrudelConfig.getInstance().saveToCache).onChange(async (value) => {
          StrudelConfig.getInstance().saveToCache = value
          await this.plugin.saveSettings()
        })
      )

    new Setting(containerEl)
      .setName('Samples to preload')
      .setDesc('Audio sample URLs to load on the first playback, one per line.')
      .addTextArea((text) =>
        text
          .setPlaceholder('Enter sample URLs, one per line')
          .setValue(StrudelConfig.getInstance().samplesToPreload.join('\n') || '')
          .onChange(async (value) => {
            StrudelConfig.getInstance().samplesToPreload = value
              .split('\n')
              .map((line) => line.trim())
              .filter((line) => line.length > 0)
            await this.plugin.saveSettings()

            GlobalStore.getInstance().refreshSamples()
          })
      )
  }
}
