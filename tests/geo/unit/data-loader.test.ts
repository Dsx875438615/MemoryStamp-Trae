import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { encodeBoundaries, encodePlaces } from '../../../scripts/geo/binary.mjs'
import { decodeManifest, loadGeoDataset } from '../../../src/features/geo/data-loader'
import { rectangle } from './helpers'

function exactBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
}

function fixture() {
  const countriesPayload = {
    schemaVersion: 1,
    countries: [{ code: 'AA', iso3: 'AAA', name: 'Aland', start: 0, count: 1 }],
    admin1: [{ key: 'AA.01', name: 'First Region' }],
  }
  const resources: Record<string, Buffer> = {
    'places.bin': encodePlaces([{ id: 1, lat: 1, lon: 2, population: 100, name: 'Place', countryCode: 'AA', admin1Key: 'AA.01' }], countriesPayload.countries, countriesPayload.admin1),
    'countries.json': Buffer.from(JSON.stringify(countriesPayload)),
    'boundaries.bin': encodeBoundaries(
      [{ countryIndex: 0, kind: 0, rings: [rectangle(-1, -1, 3, 3)], bbox: [-1, -1, 3, 3] }],
      [{ points: [[-1, 0], [3, 0]], bbox: [-1, 0, 3, 0] }],
    ),
  }
  const files = Object.fromEntries(Object.entries(resources).map(([name, buffer]) => [name, {
    path: `geo/test-v1/${name}`,
    rawBytes: buffer.byteLength,
    sha256: createHash('sha256').update(buffer).digest('hex'),
  }]))
  const manifest = {
    schemaVersion: 1,
    rulesVersion: 'rules-v1',
    activeDataset: 'test',
    datasets: { test: { datasetVersion: 'test-v1', rowCounts: { validRows: 1 }, files } },
  }
  return { resources, manifest }
}

function mockResources(resources: Record<string, Buffer>, manifest: unknown) {
  const bodies = new Map<string, Buffer>([['/MemoryStamp-Trae/geo/manifest.json', Buffer.from(JSON.stringify(manifest))]])
  for (const [name, buffer] of Object.entries(resources)) bodies.set(`/MemoryStamp-Trae/geo/test-v1/${name}`, buffer)
  const fetchMock = vi.fn(async (input: unknown, _options?: unknown) => {
    const url = String(input)
    const body = bodies.get(new URL(url).pathname)
    if (!body) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }
    return { ok: true, status: 200, arrayBuffer: async () => exactBuffer(body) }
  })
  vi.stubGlobal('location', { origin: 'https://example.test' })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('same-origin verified geo loader', () => {
  it('G014/SEC-02 loads one consistent dataset using only fixed base-path URLs', async () => {
    const { resources, manifest } = fixture()
    const fetchMock = mockResources(resources, manifest)
    const dataset = await loadGeoDataset('/MemoryStamp-Trae/')
    expect(dataset.version).toBe('test-v1')
    expect(dataset.rulesVersion).toBe('rules-v1')
    expect(dataset.places[0]).toMatchObject({ id: 1, name: 'Place', countryIndex: 0 })
    expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
      '/MemoryStamp-Trae/geo/manifest.json',
      '/MemoryStamp-Trae/geo/test-v1/places.bin',
      '/MemoryStamp-Trae/geo/test-v1/countries.json',
      '/MemoryStamp-Trae/geo/test-v1/boundaries.bin',
    ])
    for (const [input, options] of fetchMock.mock.calls) {
      const url = new URL(String(input))
      expect(url.origin).toBe('https://example.test')
      expect(url.search).toBe('')
      expect(options).toMatchObject({ method: 'GET', credentials: 'same-origin', redirect: 'error', referrerPolicy: 'no-referrer' })
    }
  })

  it('G014 rejects same-length resource corruption using SHA-256', async () => {
    const { resources, manifest } = fixture()
    resources['places.bin'][20] ^= 1
    mockResources(resources, manifest)
    await expect(loadGeoDataset('/MemoryStamp-Trae/')).rejects.toThrow(/SHA-256/)
  })

  it('G014 rejects a country payload whose schema differs from the manifest', async () => {
    const { resources, manifest } = fixture()
    const countries = JSON.parse(resources['countries.json'].toString('utf8'))
    countries.schemaVersion = 2
    resources['countries.json'] = Buffer.from(JSON.stringify(countries))
    const file = manifest.datasets.test.files['countries.json']
    file.rawBytes = resources['countries.json'].byteLength
    file.sha256 = createHash('sha256').update(resources['countries.json']).digest('hex')
    mockResources(resources, manifest)
    await expect(loadGeoDataset('/MemoryStamp-Trae/')).rejects.toThrow(/Invalid country payload/)
  })

  it('G014 rejects missing selections, malformed manifests and cross-origin bases', async () => {
    const { resources, manifest } = fixture()
    mockResources(resources, { ...manifest, activeDataset: null })
    await expect(loadGeoDataset('/MemoryStamp-Trae/')).rejects.toThrow(/No verified/)
    await expect(loadGeoDataset('https://other.example/')).rejects.toThrow(/Cross-origin/)
    expect(() => decodeManifest(new TextEncoder().encode('{"schemaVersion":2}').buffer as ArrayBuffer)).toThrow(/Invalid geo manifest/)
  })
})
