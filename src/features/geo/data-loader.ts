import { decodeBoundaries, decodeCountries, decodePlaces } from './binary'
import type { GeoDataset } from './types'

type ResourceManifest = {
  path: string
  rawBytes: number
  gzipBytes?: number
  sha256: string
}

type DatasetManifest = {
  datasetVersion: string
  rulesVersion?: string
  rowCounts: { validRows: number }
  files: Record<string, ResourceManifest>
}

export type GeoManifest = {
  schemaVersion: number
  rulesVersion: string
  activeDataset: string | null
  datasets: Record<string, DatasetManifest>
}

function fixedResourceUrl(baseUrl: string, path: string): URL {
  if (!/^geo\/[A-Za-z0-9._/-]+$/.test(path) || path.includes('..')) throw new Error('Unsafe geo resource path')
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const url = new URL(`${base}geo/manifest.json`, globalThis.location.origin)
  if (url.origin !== globalThis.location.origin) throw new Error('Cross-origin geo resources are forbidden')
  return new URL(`${base}${path}`, url.origin)
}

async function fetchResource(url: URL): Promise<ArrayBuffer> {
  const response = await fetch(url, {
    method: 'GET', credentials: 'same-origin', cache: 'force-cache',
    redirect: 'error', referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(`Geo resource unavailable (${response.status})`)
  return response.arrayBuffer()
}

async function verifyResource(url: URL, expected: ResourceManifest): Promise<ArrayBuffer> {
  const buffer = await fetchResource(url)
  if (buffer.byteLength !== expected.rawBytes) throw new Error('Geo resource byte count mismatch')
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  const actual = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  if (actual !== expected.sha256) throw new Error('Geo resource SHA-256 mismatch')
  return buffer
}

export async function loadGeoDataset(baseUrl: string, datasetOverride?: string): Promise<GeoDataset> {
  const manifestUrl = fixedResourceUrl(baseUrl, 'geo/manifest.json')
  const manifest = decodeManifest(await fetchResource(manifestUrl))
  const datasetName = datasetOverride ?? manifest.activeDataset
  if (!datasetName || !manifest.datasets[datasetName]) throw new Error('No verified offline geo dataset is selected')
  const dataset = manifest.datasets[datasetName]
  for (const name of ['places.bin', 'countries.json', 'boundaries.bin']) {
    if (!dataset.files[name]) throw new Error(`Missing geo resource manifest: ${name}`)
  }
  const [placesBuffer, countriesBuffer, boundariesBuffer] = await Promise.all([
    verifyResource(fixedResourceUrl(baseUrl, dataset.files['places.bin'].path), dataset.files['places.bin']),
    verifyResource(fixedResourceUrl(baseUrl, dataset.files['countries.json'].path), dataset.files['countries.json']),
    verifyResource(fixedResourceUrl(baseUrl, dataset.files['boundaries.bin'].path), dataset.files['boundaries.bin']),
  ])
  const countriesPayload = decodeCountries(new TextDecoder('utf-8', { fatal: true }).decode(countriesBuffer))
  if (countriesPayload.schemaVersion !== manifest.schemaVersion) throw new Error('Geo schema version mismatch')
  const places = decodePlaces(placesBuffer, countriesPayload.countries, countriesPayload.admin1)
  if (places.length !== dataset.rowCounts.validRows) throw new Error('Geo row count mismatch')
  for (let countryIndex = 0; countryIndex < countriesPayload.countries.length; countryIndex += 1) {
    const country = countriesPayload.countries[countryIndex]
    if (country.start + country.count > places.length) throw new Error('Invalid country partition')
    for (let index = country.start; index < country.start + country.count; index += 1) {
      if (places[index].countryIndex !== countryIndex) throw new Error('Country partition mismatch')
    }
  }
  const boundaries = decodeBoundaries(boundariesBuffer, countriesPayload.countries.length)
  return {
    version: dataset.datasetVersion,
    rulesVersion: manifest.rulesVersion,
    places,
    countries: countriesPayload.countries,
    admin1: countriesPayload.admin1,
    boundaries,
  }
}

export function decodeManifest(buffer: ArrayBuffer): GeoManifest {
  const manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer)) as GeoManifest
  if (manifest.schemaVersion !== 1 || typeof manifest.rulesVersion !== 'string'
    || (manifest.activeDataset !== null && typeof manifest.activeDataset !== 'string')
    || !manifest.datasets || typeof manifest.datasets !== 'object') throw new Error('Invalid geo manifest')
  for (const dataset of Object.values(manifest.datasets)) {
    if (!dataset.datasetVersion || !Number.isSafeInteger(dataset.rowCounts?.validRows)) throw new Error('Invalid dataset manifest')
    for (const file of Object.values(dataset.files ?? {})) {
      if (typeof file.path !== 'string' || !Number.isSafeInteger(file.rawBytes) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Invalid resource manifest')
    }
  }
  return manifest
}
