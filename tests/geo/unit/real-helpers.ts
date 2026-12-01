import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { decodeBoundaries, decodeCountries, decodePlaces } from '../../../src/features/geo/binary'
import type { GeoDataset } from '../../../src/features/geo/types'

function exactArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
}

export type RealDataset = {
  name: string
  manifest: any
  dataset: GeoDataset
  rawBytes: number
  gzipBytes: number
}

export async function loadRealDataset(name: string): Promise<RealDataset> {
  const publicDir = resolve('public')
  const manifest = JSON.parse(await readFile(join(publicDir, 'geo/manifest.json'), 'utf8'))
  const entry = manifest.datasets[name]
  if (!entry) throw new Error(`Missing real dataset ${name}; run npm run geo:prepare first`)
  const names = ['places.bin', 'countries.json', 'boundaries.bin'] as const
  const buffers = Object.fromEntries(await Promise.all(names.map(async (fileName) => [
    fileName,
    await readFile(join(publicDir, entry.files[fileName].path)),
  ]))) as Record<typeof names[number], Buffer>
  const countries = decodeCountries(buffers['countries.json'].toString('utf8'))
  const places = decodePlaces(exactArrayBuffer(buffers['places.bin']), countries.countries, countries.admin1)
  const boundaries = decodeBoundaries(exactArrayBuffer(buffers['boundaries.bin']), countries.countries.length)
  return {
    name,
    manifest,
    dataset: {
      version: entry.datasetVersion,
      rulesVersion: manifest.rulesVersion,
      places,
      countries: countries.countries,
      admin1: countries.admin1,
      boundaries,
    },
    rawBytes: names.reduce((sum, fileName) => sum + entry.files[fileName].rawBytes, 0),
    gzipBytes: names.reduce((sum, fileName) => sum + entry.files[fileName].gzipBytes, 0),
  }
}

export function deterministicRandom(seed = 0x4d534750): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}
