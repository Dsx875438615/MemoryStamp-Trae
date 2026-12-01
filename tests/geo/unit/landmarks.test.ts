import { beforeAll, describe, expect, it } from 'vitest'
import { GeoResolver } from '../../../src/features/geo/resolve'
import type { GeoDataset, GeoResult } from '../../../src/features/geo/types'
import { loadRealDataset } from './real-helpers'

let dataset: GeoDataset
let resolver: GeoResolver

beforeAll(async () => {
  dataset = (await loadRealDataset('cities5000')).dataset
  resolver = new GeoResolver(dataset)
})

function candidateOf(result: GeoResult) {
  return result.candidate
}

describe('G016–G024 public landmark and boundary coordinates on the frozen cities5000 data', () => {
  it.each([
    ['G016 Eiffel Tower', 48.8584, 2.2945, 'FR', /Paris/],
    ['G017 Central Park', 40.7829, -73.9654, 'US', /^(New York|Manhattan)$/],
    ['G018 Big Ben', 51.5007, -0.1246, 'GB', /London/],
    ['G019 Tokyo Tower', 35.6586, 139.7454, 'JP', /Tokyo/],
    ['G020 The Bund', 31.24, 121.49, 'CN', /Shanghai/],
    ['G021 Sydney Opera House', -33.8568, 151.2153, 'AU', /Sydney/],
  ])('%s suggests the nearby city in the correct country', (_name, lat, lon, country, city) => {
    const result = resolver.resolve(lat, lon, false)
    expect(result.status).toBe('suggested')
    expect(candidateOf(result)?.countryCode).toBe(country)
    expect(candidateOf(result)?.city ?? '').toMatch(city)
  })

  it('G022 does not automatically cross the Detroit River border', () => {
    const result = resolver.resolve(42.316, -83.031, false)
    expect(result.status).toBe('needs_confirmation')
    expect(['border_buffer', 'competing_country', 'cartographic_boundary', 'ambiguous_country']).toContain(
      result.reasonCode,
    )
  })

  it('G023 does not force a landmark name onto the Grand Canyon', () => {
    const result = resolver.resolve(36.057, -112.143, false)
    if (result.status === 'suggested') {
      expect(candidateOf(result)?.countryCode).toBe('US')
      expect(candidateOf(result)?.city ?? '').not.toMatch(/Grand Canyon/i)
    } else {
      expect(['needs_confirmation', 'no_match']).toContain(result.status)
    }
  })

  it('G024 never returns a city for the open Pacific', () => {
    const result = resolver.resolve(0, -140, false)
    expect(result.status).toBe('no_match')
    expect(result.candidate).toBeUndefined()
  })
})
