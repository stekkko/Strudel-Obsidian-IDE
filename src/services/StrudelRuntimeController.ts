export interface StrudelReplLike {
  evaluate(code: string): unknown
  stop(): unknown
  scheduler?: unknown
}

export type StrudelRuntimeFactory<TOptions> = (options: TOptions) => Promise<StrudelReplLike>

export interface StrudelRuntimeHooks {
  beforeEvaluate?(): void | Promise<void>
  onCancelled?(reason: StrudelCancellationReason): void | Promise<void>
}

export type StrudelCancellationReason = 'superseded' | 'stopped' | 'destroyed'

export class StrudelRuntimeController<TOptions = Record<string, never>> {
  private initialization: Promise<StrudelReplLike> | null = null
  private repl: StrudelReplLike | null = null
  private destroyed = false
  private generation = 0
  private callbackGeneration: number | null = null
  private callbackSuppressionDepth = 0
  private cancellationReason: StrudelCancellationReason = 'superseded'
  private evaluationQueue: Promise<void> = Promise.resolve()

  public constructor(
    private readonly factory: StrudelRuntimeFactory<TOptions>,
    private readonly loadSamples: (sources: string[]) => unknown,
    private readonly getSampleSources: () => string[],
    private readonly options: TOptions = {} as TOptions,
    private readonly hooks: StrudelRuntimeHooks = {}
  ) {}

  public get isInitialized(): boolean {
    return this.repl !== null
  }

  public get currentRepl(): StrudelReplLike | null {
    return this.repl
  }

  public get acceptsRuntimeCallbacks(): boolean {
    return (
      this.callbackSuppressionDepth === 0 &&
      this.callbackGeneration !== null &&
      this.callbackGeneration === this.generation
    )
  }

  public async ensureInitialized(): Promise<StrudelReplLike> {
    if (this.destroyed) throw new Error('Strudel runtime has been destroyed')
    if (this.repl) return this.repl

    if (this.initialization === null) {
      this.initialization = this.factory(this.options)
        .then(async (repl) => {
          if (this.destroyed) {
            this.stopReplWithoutCallbacks(repl)
            throw new Error('Strudel runtime has been destroyed')
          }

          this.repl = repl
          await this.loadSamples([...this.getSampleSources()])
          if (this.destroyed) {
            this.stopReplWithoutCallbacks(repl)
            this.repl = null
            throw new Error('Strudel runtime has been destroyed')
          }
          return repl
        })
        .catch((error: unknown) => {
          this.initialization = null
          throw error
        })
    }

    return this.initialization
  }

  public async evaluate(code: string): Promise<unknown> {
    const generation = ++this.generation
    this.cancellationReason = 'superseded'
    const evaluation = this.evaluationQueue.then(async () => {
      if (generation !== this.generation) {
        await this.cancelTerminalRequest()
        return undefined
      }
      await this.hooks.beforeEvaluate?.()
      if (generation !== this.generation) {
        await this.cancelTerminalRequest()
        return undefined
      }

      const repl = await this.ensureInitialized()
      if (this.destroyed) throw new Error('Strudel runtime has been destroyed')
      if (generation !== this.generation) {
        await this.cancelTerminalRequest()
        return undefined
      }

      this.callbackGeneration = generation
      const result = await repl.evaluate(code)
      if (this.destroyed) {
        this.stopReplWithoutCallbacks(repl)
        throw new Error('Strudel runtime has been destroyed')
      }
      if (generation !== this.generation) {
        this.stopReplWithoutCallbacks(repl)
        await this.hooks.onCancelled?.(this.cancellationReason)
        return undefined
      }
      return result
    })
    this.evaluationQueue = evaluation.then(
      (): void => undefined,
      (): void => undefined
    )
    return evaluation
  }

  public stop(): void {
    this.generation += 1
    this.cancellationReason = 'stopped'
    if (this.repl) this.stopReplWithoutCallbacks(this.repl)
  }

  public destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.generation += 1
    this.cancellationReason = 'destroyed'
    if (this.repl) this.stopReplWithoutCallbacks(this.repl)
    this.repl = null
  }

  private stopReplWithoutCallbacks(repl: StrudelReplLike): void {
    this.callbackSuppressionDepth += 1
    try {
      repl.stop()
    } finally {
      this.callbackSuppressionDepth -= 1
    }
  }

  private async cancelTerminalRequest(): Promise<void> {
    if (this.cancellationReason !== 'superseded') {
      await this.hooks.onCancelled?.(this.cancellationReason)
    }
  }
}
