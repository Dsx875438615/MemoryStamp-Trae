import type { GeoResult } from './types'

type PendingRequest = {
  resolve: (result: GeoResult) => void
  reject: (error: Error) => void
}

type WorkerMessage =
  | { type: 'ready'; datasetVersion: string; rulesVersion: string }
  | { type: 'result'; requestId: number; result: GeoResult }
  | { type: 'engine-error'; message: string }

export class GeoAbortError extends Error {
  constructor() {
    super('Geo request canceled')
    this.name = 'GeoAbortError'
  }
}

/**
 * Main-thread facade for the single Geo Worker. One dataset load per session,
 * fixed same-origin resource paths, and explicit cancellation so a removed
 * photo can never receive a late result it did not ask for.
 */
export class GeoClient {
  private worker: Worker | null = null
  private pending = new Map<number, PendingRequest>()
  private nextRequestId = 1
  private ready: Promise<void> | null = null
  private disposed = false
  datasetVersion: string | null = null

  constructor(private readonly baseUrl: string) {}

  enable(): Promise<void> {
    if (this.disposed) return Promise.reject(new Error('Geo client was disposed'))
    if (this.ready) return this.ready

    this.ready = new Promise<void>((resolve, reject) => {
      let settled = false
      const worker = new Worker(new URL('./geo.worker.ts', import.meta.url), { type: 'module' })
      this.worker = worker

      const fail = (error: Error) => {
        this.ready = null
        this.worker = null
        worker.terminate()
        for (const pending of this.pending.values()) pending.reject(error)
        this.pending.clear()
        if (!settled) {
          settled = true
          reject(error)
        }
      }

      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data
        if (message.type === 'ready') {
          this.datasetVersion = message.datasetVersion
          if (!settled) {
            settled = true
            resolve()
          }
          return
        }
        if (message.type === 'result') {
          const pending = this.pending.get(message.requestId)
          if (pending) {
            this.pending.delete(message.requestId)
            pending.resolve(message.result)
          }
          return
        }
        fail(new Error(message.message))
      }

      worker.onerror = (event) => {
        fail(new Error(event.message || 'The offline place worker stopped unexpectedly'))
      }

      worker.postMessage({ type: 'init', baseUrl: this.baseUrl })
    })

    return this.ready
  }

  async detect(lat: number, lon: number): Promise<GeoResult> {
    await this.enable()
    const worker = this.worker
    if (!worker) throw new Error('The offline place worker is unavailable')
    const requestId = this.nextRequestId
    this.nextRequestId += 1
    return new Promise<GeoResult>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject })
      worker.postMessage({ type: 'resolve', requestId, lat, lon })
    })
  }

  cancelAll(): void {
    for (const pending of this.pending.values()) pending.reject(new GeoAbortError())
    this.pending.clear()
  }

  dispose(): void {
    this.disposed = true
    this.cancelAll()
    this.worker?.terminate()
    this.worker = null
    this.ready = null
  }
}
