import * as core from './core/index.mjs'
import * as mini from './mini/index.mjs'
import * as tonal from './tonal/index.mjs'
import * as webaudio from './webaudio/index.mjs'
import * as transpiler from './transpiler/index.mjs'
import * as draw from './draw/index.mjs'
import * as midi from './midi/index.mjs'
import * as soundfonts from './soundfonts/index.mjs'
import * as superdough from './superdough/index.mjs'
import * as supradough from './supradough/index.mjs'
import * as xen from './xen/index.mjs'

import {
  initAudio,
  resumeAudioContextIfInitialized,
  stopAllSoundSources,
  suspendAudioContextIfInitialized,
  webaudioRepl,
} from './webaudio/index.mjs'
import { evaluate as _evaluate } from './transpiler/index.mjs'
import { miniAllStrings } from './mini/index.mjs'
import { configureStudioWidgetCleanup, getStudioEvalScope } from '@/studio/StudioWidgets'

export async function initStrudel(options = {}) {
  core.installMouseSignalListener()
  midi.installMidiMessageListener()
  superdough.installDspMessageListener()
  configureStudioWidgetCleanup({
    clearAnalyser: superdough.clearAnalyser,
    clearSpectrumFrame: webaudio.clearSpectrumFrame,
  })
  options.miniAllStrings !== false && miniAllStrings()
  const repl = webaudioRepl({ ...options, transpiler: transpiler.transpiler })

  superdough.registerSynthSounds()
  soundfonts.registerSoundfonts()

  core.evalScope(core, mini, tonal, webaudio, getStudioEvalScope())

  setTimeout(() => repl.scheduler.now())

  return repl
}

let audioInitialization
let audioTransition = Promise.resolve()

function queueAudioTransition(operation) {
  const transition = audioTransition.catch(() => undefined).then(operation)
  audioTransition = transition
  return transition
}

export function prepareAudio() {
  return queueAudioTransition(async () => {
    if (!audioInitialization) {
      audioInitialization = initAudio().catch((error) => {
        audioInitialization = undefined
        throw error
      })
    }
    await audioInitialization
    await resumeAudioContextIfInitialized()
  })
}

export function panicAudio() {
  stopAllSoundSources()
  midi.stopMidiOutputs()
  superdough.stopDspWorklet()
  webaudio.stopSupradoughWorklet()
}

export function suspendAudio() {
  panicAudio()
  return queueAudioTransition(() => suspendAudioContextIfInitialized())
}

export function disposeStrudelEnvironment() {
  core.disposeMouseSignalListener()
  core.disposeKeyboardStateListeners()
  superdough.disposeAudioOnFirstClickListener()
  superdough.disposeDspWorklet()
  draw.disposeDraw()
  return midi.disposeMidi()
}

export async function samples(urls) {
  const results = await Promise.allSettled(urls.map((url) => superdough.samples(url)))
  const failures = results.filter((result) => result.status === 'rejected')
  if (failures.length) {
    console.warn(`Could not load ${failures.length} of ${urls.length} Strudel sample sources.`)
  }
  return results
}

