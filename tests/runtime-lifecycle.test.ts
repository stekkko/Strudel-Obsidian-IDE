import { describe, expect, it, vi } from 'vitest'
import { StrudelRuntimeController } from '../src/services/StrudelRuntimeController'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((fulfill) => {
    resolve = fulfill
  })
  return { promise, resolve }
}

describe('StrudelRuntimeController', () => {
  it('initializes lazily once and lets the latest queued evaluation win', async () => {
    const repl = { evaluate: vi.fn(), stop: vi.fn() }
    const factory = vi.fn(async () => repl)
    const loadSamples = vi.fn()
    const runtime = new StrudelRuntimeController(factory, loadSamples, () => ['samples.json'])

    expect(factory).not.toHaveBeenCalled()
    expect(runtime.isInitialized).toBe(false)

    await Promise.all([runtime.evaluate('sound("bd")'), runtime.evaluate('sound("sd")')])

    expect(factory).toHaveBeenCalledTimes(1)
    expect(loadSamples).toHaveBeenCalledWith(['samples.json'])
    expect(repl.evaluate).toHaveBeenCalledTimes(1)
    expect(repl.evaluate).toHaveBeenCalledWith('sound("sd")')
    expect(runtime.isInitialized).toBe(true)
  })

  it('makes stop a safe no-op before initialization', () => {
    const factory = vi.fn()
    const runtime = new StrudelRuntimeController(factory, vi.fn(), () => [])

    runtime.stop()

    expect(factory).not.toHaveBeenCalled()
  })

  it('stops an initialized repl exactly once when destroyed', async () => {
    const repl = { evaluate: vi.fn(), stop: vi.fn() }
    const runtime = new StrudelRuntimeController(
      vi.fn(async () => repl),
      vi.fn(),
      () => []
    )
    await runtime.evaluate('sound("bd")')

    runtime.destroy()
    runtime.destroy()

    expect(repl.stop).toHaveBeenCalledTimes(1)
    await expect(runtime.evaluate('sound("sd")')).rejects.toThrow('destroyed')
  })

  it('stops a repl that finishes initialization after destruction', async () => {
    const pending = deferred<{
      evaluate: ReturnType<typeof vi.fn>
      stop: ReturnType<typeof vi.fn>
    }>()
    const repl = { evaluate: vi.fn(), stop: vi.fn() }
    const runtime = new StrudelRuntimeController(
      vi.fn(() => pending.promise),
      vi.fn(),
      () => []
    )
    const evaluation = runtime.evaluate('sound("bd")')

    await vi.waitFor(() => expect(runtime.isInitialized).toBe(false))
    await Promise.resolve()

    runtime.destroy()
    pending.resolve(repl)

    await expect(evaluation).rejects.toThrow('destroyed')
    expect(repl.evaluate).not.toHaveBeenCalled()
    expect(repl.stop).toHaveBeenCalledTimes(1)
  })

  it('does not evaluate after Stop is requested during initialization', async () => {
    const pending = deferred<{
      evaluate: ReturnType<typeof vi.fn>
      stop: ReturnType<typeof vi.fn>
    }>()
    const repl = { evaluate: vi.fn(), stop: vi.fn() }
    const runtime = new StrudelRuntimeController(
      vi.fn(() => pending.promise),
      vi.fn(),
      () => []
    )
    const evaluation = runtime.evaluate('sound("bd")')

    await Promise.resolve()

    runtime.stop()
    pending.resolve(repl)

    await expect(evaluation).resolves.toBeUndefined()
    expect(repl.evaluate).not.toHaveBeenCalled()
    expect(repl.stop).not.toHaveBeenCalled()
  })

  it('serializes evaluations and stops stale playback before the latest code runs', async () => {
    const first = deferred<void>()
    const events: string[] = []
    const repl = {
      evaluate: vi.fn(async (code: string) => {
        events.push(`start:${code}`)
        if (code === 'first') await first.promise
        events.push(`end:${code}`)
      }),
      stop: vi.fn(() => events.push('stop')),
    }
    const runtime = new StrudelRuntimeController(
      vi.fn(async () => repl),
      vi.fn(),
      () => []
    )
    const firstEvaluation = runtime.evaluate('first')
    await vi.waitFor(() => expect(repl.evaluate).toHaveBeenCalledTimes(1))
    const secondEvaluation = runtime.evaluate('second')

    first.resolve()
    await Promise.all([firstEvaluation, secondEvaluation])

    expect(events).toEqual(['start:first', 'end:first', 'stop', 'start:second', 'end:second'])
  })

  it('suppresses callbacks caused by an internal stale stop', async () => {
    const first = deferred<void>()
    let runtime!: StrudelRuntimeController
    const acceptedDuringStop: boolean[] = []
    const repl = {
      evaluate: vi.fn(async (code: string) => {
        if (code === 'first') await first.promise
      }),
      stop: vi.fn(() => acceptedDuringStop.push(runtime.acceptsRuntimeCallbacks)),
    }
    runtime = new StrudelRuntimeController(
      vi.fn(async () => repl),
      vi.fn(),
      () => []
    )

    const firstEvaluation = runtime.evaluate('first')
    await vi.waitFor(() => expect(repl.evaluate).toHaveBeenCalledTimes(1))
    const secondEvaluation = runtime.evaluate('second')
    first.resolve()
    await Promise.all([firstEvaluation, secondEvaluation])

    expect(acceptedDuringStop).toEqual([false])
    expect(runtime.acceptsRuntimeCallbacks).toBe(true)
  })

  it('awaits teardown when destroyed during asynchronous preparation', async () => {
    const preparation = deferred<void>()
    const teardown = deferred<void>()
    const onCancelled = vi.fn(() => teardown.promise)
    const factory = vi.fn(async () => ({ evaluate: vi.fn(), stop: vi.fn() }))
    const runtime = new StrudelRuntimeController(
      factory,
      vi.fn(),
      () => [],
      {},
      {
        beforeEvaluate: () => preparation.promise,
        onCancelled,
      }
    )
    const evaluation = runtime.evaluate('sound("bd")')
    await Promise.resolve()

    runtime.destroy()
    preparation.resolve()
    await vi.waitFor(() => expect(onCancelled).toHaveBeenCalledWith('destroyed'))
    expect(factory).not.toHaveBeenCalled()

    teardown.resolve()
    await expect(evaluation).resolves.toBeUndefined()
  })
})
