import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  disposeMouseSignalListener,
  installMouseSignalListener,
} from '../src/strudel/core/signal.mjs'
import {
  disposeKeyboardStateListeners,
  installKeyboardStateListeners,
} from '../src/strudel/core/util.mjs'
import { cleanupDraw, disposeDraw, getDrawContext } from '../src/strudel/draw/draw.mjs'

function eventTarget(body?: { clientWidth: number; clientHeight: number }) {
  return {
    body,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
}

afterEach(() => {
  disposeMouseSignalListener()
  disposeKeyboardStateListeners()
  disposeDraw()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('managed browser resources', () => {
  it('installs listeners once, transfers ownership, and removes them on disposal', () => {
    const firstDocument = eventTarget({ clientWidth: 800, clientHeight: 600 })
    const secondDocument = eventTarget({ clientWidth: 640, clientHeight: 480 })
    const firstWindow = eventTarget()
    const secondWindow = eventTarget()

    installMouseSignalListener(firstDocument)
    installMouseSignalListener(firstDocument)
    installKeyboardStateListeners(firstWindow)
    installKeyboardStateListeners(firstWindow)

    expect(firstDocument.addEventListener).toHaveBeenCalledTimes(1)
    expect(firstWindow.addEventListener).toHaveBeenCalledTimes(2)

    installMouseSignalListener(secondDocument)
    installKeyboardStateListeners(secondWindow)

    expect(firstDocument.removeEventListener).toHaveBeenCalledWith(
      'mousemove',
      firstDocument.addEventListener.mock.calls[0][1]
    )
    expect(firstWindow.removeEventListener.mock.calls).toEqual([
      ['keydown', firstWindow.addEventListener.mock.calls[0][1]],
      ['keyup', firstWindow.addEventListener.mock.calls[1][1]],
    ])

    disposeMouseSignalListener()
    disposeKeyboardStateListeners()

    expect(secondDocument.removeEventListener).toHaveBeenCalledWith(
      'mousemove',
      secondDocument.addEventListener.mock.calls[0][1]
    )
    expect(secondWindow.removeEventListener.mock.calls).toEqual([
      ['keydown', secondWindow.addEventListener.mock.calls[0][1]],
      ['keyup', secondWindow.addEventListener.mock.calls[1][1]],
    ])
  })

  it('removes a draw surface, its resize listener, and its pending resize timeout', () => {
    vi.useFakeTimers()
    const context = { canvas: undefined as unknown, clearRect: vi.fn() }
    const canvas = {
      id: '',
      width: 0,
      height: 0,
      style: {} as Record<string, string> | string,
      ownerDocument: undefined as unknown,
      getContext: vi.fn(() => {
        context.canvas = canvas
        return context
      }),
      remove: vi.fn(),
    }
    const targetWindow = {
      devicePixelRatio: 2,
      innerWidth: 400,
      innerHeight: 300,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
    const targetDocument = {
      body: { prepend: vi.fn() },
      defaultView: targetWindow,
      querySelector: vi.fn(() => null),
      createElement: vi.fn(() => canvas),
    }
    canvas.ownerDocument = targetDocument
    vi.stubGlobal('window', targetWindow)
    vi.stubGlobal('document', targetDocument)

    getDrawContext('lifecycle-canvas')
    const resizeListener = targetWindow.addEventListener.mock.calls[0][1]
    targetWindow.innerWidth = 900
    resizeListener()

    disposeDraw('lifecycle-canvas')
    vi.runAllTimers()

    expect(canvas.width).toBe(800)
    expect(targetWindow.removeEventListener).toHaveBeenCalledWith('resize', resizeListener)
    expect(canvas.remove).toHaveBeenCalledTimes(1)

    cleanupDraw(false)
    expect(targetDocument.createElement).toHaveBeenCalledTimes(1)
  })
})

describe('asynchronous audio resources', () => {
  it('disposes a DSP worklet that finishes loading after cancellation', async () => {
    vi.resetModules()
    let finishLoading!: () => void
    const loading = new Promise<void>((resolve) => {
      finishLoading = resolve
    })
    const audioContext = {
      audioWorklet: { addModule: vi.fn(() => loading) },
      destination: {},
    }
    const workletNodes: Array<{
      connect: ReturnType<typeof vi.fn>
      disconnect: ReturnType<typeof vi.fn>
      port: {
        postMessage: ReturnType<typeof vi.fn>
        close: ReturnType<typeof vi.fn>
      }
    }> = []

    class FakeAudioWorkletNode {
      connect = vi.fn()
      disconnect = vi.fn()
      port = { postMessage: vi.fn(), close: vi.fn() }

      constructor() {
        workletNodes.push(this)
      }
    }

    vi.doMock('../src/strudel/superdough/audioContext.mjs', () => ({
      getAudioContext: () => audioContext,
    }))
    vi.stubGlobal('AudioWorkletNode', FakeAudioWorkletNode)
    vi.stubGlobal(
      'btoa',
      vi.fn(() => 'encoded-worklet')
    )

    const { dough, stopDspWorklet } = await import('../src/strudel/superdough/dspworklet.mjs')
    const pendingWorklet = dough('const dsp = () => 0;')
    await vi.waitFor(() => expect(audioContext.audioWorklet.addModule).toHaveBeenCalledTimes(1))

    stopDspWorklet()
    finishLoading()
    await pendingWorklet

    expect(workletNodes).toHaveLength(1)
    expect(workletNodes[0].connect).not.toHaveBeenCalled()
    expect(workletNodes[0].port.postMessage).toHaveBeenCalledWith('stop')
    expect(workletNodes[0].disconnect).toHaveBeenCalledTimes(1)
    expect(workletNodes[0].port.close).toHaveBeenCalledTimes(1)

    vi.doUnmock('../src/strudel/superdough/audioContext.mjs')
  })

  it('redelivers a cached sample after the supradough worklet is recreated', async () => {
    vi.resetModules()
    const worklets = [
      {
        port: { postMessage: vi.fn(), close: vi.fn() },
        disconnect: vi.fn(),
      },
      {
        port: { postMessage: vi.fn(), close: vi.fn() },
        disconnect: vi.fn(),
      },
    ]
    const getWorklet = vi.fn(() => worklets.shift())
    const loadCacheFile = vi.fn(async () => new ArrayBuffer(4))
    const audioContext = {
      decodeAudioData: vi.fn(async () => ({
        numberOfChannels: 1,
        sampleRate: 48000,
        getChannelData: () => new Float32Array([0, 0]),
      })),
    }

    class FakePattern {}

    vi.doMock('../src/strudel/core/index.mjs', () => ({ Pattern: FakePattern }))
    vi.doMock('../src/strudel/superdough/index.mjs', () => ({
      connectToDestination: vi.fn(),
      getAudioContext: () => audioContext,
      getWorklet,
    }))
    vi.doMock('../src/services/CacheService', () => ({
      CacheService: class {
        escapeFileName(value: string) {
          return value
        }

        loadCacheFile = loadCacheFile
        saveCacheFile = vi.fn()
      },
    }))

    const { doughsamples, stopSupradoughWorklet } = await import(
      '../src/strudel/webaudio/supradough.mjs'
    )
    await doughsamples({ bd: ['/bd.wav'] }, 'https://samples.example')

    let trigger!: (hap: unknown, now: number, cps: number, begin: number) => void
    const pattern = {
      onTrigger(callback: typeof trigger) {
        trigger = callback
        return this
      },
    }
    ;(FakePattern.prototype as { supradough: () => unknown }).supradough.call(pattern)

    trigger({ value: { s: 'bd' }, duration: 1 }, 0, 1, 0)
    await vi.waitFor(() =>
      expect(getWorklet.mock.results[0].value.port.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ sample: 'bd:0' })
      )
    )
    trigger({ value: { s: 'bd' }, duration: 1 }, 0, 1, 0)
    await Promise.resolve()

    const firstWorklet = getWorklet.mock.results[0].value
    expect(
      firstWorklet.port.postMessage.mock.calls.filter(([message]) => message.sample === 'bd:0')
    ).toHaveLength(1)
    stopSupradoughWorklet()
    trigger({ value: { s: 'bd' }, duration: 1 }, 0, 1, 0)

    await vi.waitFor(() =>
      expect(getWorklet.mock.results[1].value.port.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ sample: 'bd:0' })
      )
    )

    expect(loadCacheFile).toHaveBeenCalledTimes(1)
    expect(firstWorklet.disconnect).toHaveBeenCalledTimes(1)
    expect(firstWorklet.port.close).toHaveBeenCalledTimes(1)

    stopSupradoughWorklet()
    vi.doUnmock('../src/strudel/core/index.mjs')
    vi.doUnmock('../src/strudel/superdough/index.mjs')
    vi.doUnmock('../src/services/CacheService')
  })
})
