import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STRUDEL_SETTINGS,
  parseStrudelSettings,
  type StrudelSettingsData,
} from '../src/services/StrudelConfig'

describe('parseStrudelSettings', () => {
  it('migrates the unversioned 0.0.3 shape without losing valid values', () => {
    const legacy = {
      cacheDir: '08-Assets/Strudel cache',
      saveToCache: false,
      samplesToPreload: ['https://example.com/one.json'],
    }

    expect(parseStrudelSettings(legacy)).toEqual({
      ...DEFAULT_STRUDEL_SETTINGS,
      cacheDir: legacy.cacheDir,
      saveToCache: legacy.saveToCache,
      samplesToPreload: legacy.samplesToPreload,
    })
  })

  it('validates corrupt fields independently and returns fresh arrays', () => {
    const corrupt = {
      schemaVersion: 999,
      cacheDir: 42,
      saveToCache: 'yes',
      samplesToPreload: ['https://example.com/valid.json', 7, '', '  '],
      studioFolder: '../outside',
      editorFontSize: 200,
      showLineNumbers: 'yes',
      lineWrapping: false,
    }

    const parsed = parseStrudelSettings(corrupt)

    expect(parsed.schemaVersion).toBe(1)
    expect(parsed.cacheDir).toBeNull()
    expect(parsed.saveToCache).toBe(true)
    expect(parsed.samplesToPreload).toEqual(['https://example.com/valid.json'])
    expect(parsed.studioFolder).toBe(DEFAULT_STRUDEL_SETTINGS.studioFolder)
    expect(parsed.editorFontSize).toBe(DEFAULT_STRUDEL_SETTINGS.editorFontSize)
    expect(parsed.showLineNumbers).toBe(true)
    expect(parsed.lineWrapping).toBe(false)
    expect(parsed.samplesToPreload).not.toBe(DEFAULT_STRUDEL_SETTINGS.samplesToPreload)
  })

  it('round-trips a valid current settings object', () => {
    const current: StrudelSettingsData = {
      schemaVersion: 1,
      cacheDir: 'Audio/Cache',
      saveToCache: true,
      samplesToPreload: ['github:tidalcycles/dirt-samples'],
      studioFolder: 'Music/Strudel',
      editorFontSize: 21,
      showLineNumbers: false,
      lineWrapping: true,
    }

    expect(parseStrudelSettings(current)).toEqual(current)
  })

  it('rejects absolute, UNC, and traversal-like vault paths before normalization', () => {
    for (const studioFolder of ['/tmp/tunes', '\\\\server\\share', 'Music/./Tunes']) {
      expect(parseStrudelSettings({ studioFolder }).studioFolder).toBe(
        DEFAULT_STRUDEL_SETTINGS.studioFolder
      )
    }
  })
})
