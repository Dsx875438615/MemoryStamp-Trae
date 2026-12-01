import { loadGeoDataset } from './data-loader'
import { GeoResolver } from './resolve'
import type { GeoResult } from './types'

type InitRequest = { type: 'init'; baseUrl: string }
type ResolveRequest = { type: 'resolve'; requestId: number; lat: number; lon: number }
type Request = InitRequest | ResolveRequest

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Request>) => void) | null
  postMessage: (message: unknown) => void
}

let resolver: GeoResolver | null = null
let initializing: Promise<void> | null = null

async function ensureDataset(baseUrl: string): Promise<void> {
  if (resolver) return
  if (!initializing) {
    initializing = loadGeoDataset(baseUrl)
      .then((dataset) => {
        resolver = new GeoResolver(dataset)
        scope.postMessage({ type: 'ready', datasetVersion: dataset.version, rulesVersion: dataset.rulesVersion })
      })
      .catch((error) => {
        initializing = null
        throw error
      })
  }
  await initializing
}

scope.onmessage = (event) => {
  const request = event.data

  if (request.type === 'init') {
    void ensureDataset(request.baseUrl).catch((error: unknown) => {
      scope.postMessage({
        type: 'engine-error',
        message: error instanceof Error ? error.message : String(error),
      })
    })
    return
  }

  if (request.type === 'resolve') {
    if (!resolver) {
      scope.postMessage({ type: 'engine-error', message: 'Geo data is not initialized' })
      return
    }
    const result: GeoResult = resolver.resolve(request.lat, request.lon)
    scope.postMessage({ type: 'result', requestId: request.requestId, result })
  }
}

export {}
