import { normalizePath } from '@/helpers/pathHelpers'

export const STRUDEL_SETTINGS_SCHEMA_VERSION = 1 as const

export interface StrudelSettingsData {
  schemaVersion: typeof STRUDEL_SETTINGS_SCHEMA_VERSION
  cacheDir: string | null
  saveToCache: boolean
  samplesToPreload: string[]
  studioFolder: string
  editorFontSize: number
  showLineNumbers: boolean
  lineWrapping: boolean
}

const defaultSamples: string[] = [
  'https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json',
  'https://raw.githubusercontent.com/felixroos/dough-samples/main/piano.json',
  'https://raw.githubusercontent.com/felixroos/dough-samples/main/Dirt-Samples.json',
  'https://raw.githubusercontent.com/felixroos/dough-samples/main/EmuSP12.json',
  'https://raw.githubusercontent.com/felixroos/dough-samples/main/vcsl.json',
  'https://raw.githubusercontent.com/felixroos/dough-samples/main/mridangam.json',
]

export const DEFAULT_STRUDEL_SETTINGS: Readonly<StrudelSettingsData> = Object.freeze({
  schemaVersion: STRUDEL_SETTINGS_SCHEMA_VERSION,
  cacheDir: null,
  saveToCache: true,
  samplesToPreload: Object.freeze([...defaultSamples]) as unknown as string[],
  studioFolder: 'Strudel',
  editorFontSize: 16,
  showLineNumbers: true,
  lineWrapping: true,
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseVaultPath(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const rawPath = value.trim().replace(/\\/g, '/')
  if (
    rawPath === '' ||
    rawPath.startsWith('/') ||
    /^[a-zA-Z]:/.test(rawPath) ||
    rawPath.split('/').some((segment) => segment === '.' || segment === '..')
  ) {
    return null
  }

  return normalizePath(rawPath)
}

export function parseStrudelSettings(data: unknown): StrudelSettingsData {
  const source = isRecord(data) ? data : {}
  const samples = Array.isArray(source.samplesToPreload)
    ? source.samplesToPreload
        .filter((sample): sample is string => typeof sample === 'string')
        .map((sample) => sample.trim())
        .filter(Boolean)
    : [...defaultSamples]
  const editorFontSize = source.editorFontSize

  return {
    schemaVersion: STRUDEL_SETTINGS_SCHEMA_VERSION,
    cacheDir: source.cacheDir === null ? null : parseVaultPath(source.cacheDir),
    saveToCache:
      typeof source.saveToCache === 'boolean'
        ? source.saveToCache
        : DEFAULT_STRUDEL_SETTINGS.saveToCache,
    samplesToPreload: samples,
    studioFolder: parseVaultPath(source.studioFolder) ?? DEFAULT_STRUDEL_SETTINGS.studioFolder,
    editorFontSize:
      typeof editorFontSize === 'number' &&
      Number.isInteger(editorFontSize) &&
      editorFontSize >= 12 &&
      editorFontSize <= 32
        ? editorFontSize
        : DEFAULT_STRUDEL_SETTINGS.editorFontSize,
    showLineNumbers:
      typeof source.showLineNumbers === 'boolean'
        ? source.showLineNumbers
        : DEFAULT_STRUDEL_SETTINGS.showLineNumbers,
    lineWrapping:
      typeof source.lineWrapping === 'boolean'
        ? source.lineWrapping
        : DEFAULT_STRUDEL_SETTINGS.lineWrapping,
  }
}

export class StrudelConfig {
  private static instance: StrudelConfig

  public cacheDir: string | null = DEFAULT_STRUDEL_SETTINGS.cacheDir
  public saveToCache = DEFAULT_STRUDEL_SETTINGS.saveToCache
  public samplesToPreload: string[] = [...DEFAULT_STRUDEL_SETTINGS.samplesToPreload]
  public studioFolder = DEFAULT_STRUDEL_SETTINGS.studioFolder
  public editorFontSize = DEFAULT_STRUDEL_SETTINGS.editorFontSize
  public showLineNumbers = DEFAULT_STRUDEL_SETTINGS.showLineNumbers
  public lineWrapping = DEFAULT_STRUDEL_SETTINGS.lineWrapping

  private constructor() {
    return
  }

  public static getInstance(): StrudelConfig {
    if (!StrudelConfig.instance) {
      StrudelConfig.instance = new StrudelConfig()
    }
    return StrudelConfig.instance
  }

  public applySettings(data?: unknown): void {
    const settings = parseStrudelSettings(data)
    this.cacheDir = settings.cacheDir
    this.saveToCache = settings.saveToCache
    this.samplesToPreload = [...settings.samplesToPreload]
    this.studioFolder = settings.studioFolder
    this.editorFontSize = settings.editorFontSize
    this.showLineNumbers = settings.showLineNumbers
    this.lineWrapping = settings.lineWrapping
  }

  public getCacheDir(): string | null {
    return this.cacheDir && normalizePath(this.cacheDir)
  }

  public toDTO(): StrudelSettingsData {
    return {
      schemaVersion: STRUDEL_SETTINGS_SCHEMA_VERSION,
      cacheDir: this.cacheDir,
      saveToCache: this.saveToCache,
      samplesToPreload: [...this.samplesToPreload],
      studioFolder: this.studioFolder,
      editorFontSize: this.editorFontSize,
      showLineNumbers: this.showLineNumbers,
      lineWrapping: this.lineWrapping,
    }
  }
}
