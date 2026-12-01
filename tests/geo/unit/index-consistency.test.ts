import { mkdir, writeFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { locateCountry } from '../../../src/features/geo/boundaries'
import { GeoResolver } from '../../../src/features/geo/resolve'
import { deterministicRandom, loadRealDataset } from './real-helpers'

const reports: any[] = []

describe.each(['cities5000', 'cities1000'])('G013 real full-database index consistency: %s', (name) => {
  it('matches naive spherical scans for 500 deterministic land queries', async () => {
    const real = await loadRealDataset(name)
    const resolver = new GeoResolver(real.dataset)
    const random = deterministicRandom(name === 'cities5000' ? 0x5000 : 0x1000)
    let compared = 0
    let attempts = 0
    let maximumDistanceErrorKm = 0
    while (compared < 500 && attempts < 100000) {
      attempts += 1
      const lat = Math.asin(random() * 2 - 1) * 180 / Math.PI
      const lon = random() * 360 - 180
      const location = locateCountry(real.dataset.boundaries, lon, lat)
      const countryIndex = location.countryIndex
      if (countryIndex === undefined || real.dataset.countries[countryIndex]?.count === 0) continue
      const indexed = resolver.nearestForCountry(countryIndex, lat, lon)
      const naive = resolver.nearestForCountry(countryIndex, lat, lon, true)
      expect(indexed.map((item) => item.place.id), `query ${compared} at ${lat},${lon}`).toEqual(naive.map((item) => item.place.id))
      for (let index = 0; index < indexed.length; index += 1) {
        const error = Math.abs(indexed[index].distanceKm - naive[index].distanceKm)
        maximumDistanceErrorKm = Math.max(maximumDistanceErrorKm, error)
        expect(error).toBeLessThanOrEqual(0.01)
      }
      compared += 1
    }
    expect(compared).toBe(500)
    reports.push({ dataset: name, datasetVersion: real.dataset.version, compared, attempts, maximumDistanceErrorKm, passed: true })
    if (reports.length === 2) {
      await mkdir('docs/test-results', { recursive: true })
      await writeFile('docs/test-results/geo-index-consistency.json', `${JSON.stringify({ generatedAtUtc: new Date().toISOString(), reports }, null, 2)}\n`)
    }
  }, 120000)
})
