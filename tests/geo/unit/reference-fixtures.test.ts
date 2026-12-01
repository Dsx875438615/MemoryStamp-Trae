import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { loadReferenceLocations, REFERENCE_FIXTURE_PATH } from './reference-helpers'

const minimumCounts = { major_city: 70, town_suburb: 45, rural_nature: 25, border_disputed: 20, coast_island: 20, ocean_polar_dateline: 20 }

describe('frozen independent public reference fixtures', () => {
  it('G025 contains stratified sources, aliases, countries and an 80-row frozen holdout', async () => {
    const rows = await loadReferenceLocations()
    expect(rows.length).toBeGreaterThanOrEqual(200)
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length)
    expect(rows.filter((row) => row.split === 'holdout').length).toBeGreaterThanOrEqual(80)
    const countries = new Set<string>()
    const names = new Map<string, Set<string>>()
    for (const [category, minimum] of Object.entries(minimumCounts)) {
      const group = rows.filter((row) => row.category === category)
      expect(group.length).toBeGreaterThanOrEqual(minimum)
      expect(group.filter((row) => row.split === 'holdout').length).toBeGreaterThanOrEqual(Math.ceil(minimum * 0.4))
    }
    for (const row of rows) {
      expect(Number.isFinite(row.lat)).toBe(true)
      expect(Number.isFinite(row.lon)).toBe(true)
      expect(row.lat).toBeGreaterThanOrEqual(-90)
      expect(row.lat).toBeLessThanOrEqual(90)
      expect(row.lon).toBeGreaterThanOrEqual(-180)
      expect(row.lon).toBeLessThanOrEqual(180)
      expect(['suggested_city', 'needs_confirmation', 'no_match']).toContain(row.expectedBehavior)
      expect(['tune', 'holdout']).toContain(row.split)
      expect(row.sourceUrl.startsWith('https://naturalearth.s3.amazonaws.com/')).toBe(true)
      expect(row.sourceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(row.referenceNotes.length).toBeGreaterThan(10)
      row.expectedCountryCodes.forEach((code) => countries.add(code))
      if (row.expectedBehavior === 'suggested_city') {
        expect(row.acceptableCityNames.length).toBeGreaterThan(0)
        expect(row.expectedCountryCodes.length).toBeGreaterThan(0)
        const key = row.acceptableCityNames[0].toLocaleLowerCase('en')
        if (!names.has(key)) names.set(key, new Set())
        row.expectedCountryCodes.forEach((code) => names.get(key)!.add(code))
      }
    }
    expect(countries.size).toBeGreaterThanOrEqual(25)
    for (const code of ['US', 'CA', 'GB', 'FR', 'DE', 'JP', 'CN', 'AU', 'IN', 'BR', 'ZA']) expect(countries.has(code)).toBe(true)
    expect([...names.values()].some((codes) => codes.size > 1)).toBe(true)
    expect(rows.some((row) => row.acceptableCityNames.some((name) => /[^\u0000-\u024f\u1e00-\u1eff]/u.test(name)))).toBe(true)
    expect(rows.some((row) => Math.abs(Math.abs(row.lon) - 180) <= 3)).toBe(true)
  })

  it('G025 locks the CSV hash and records six inhabited continents before A/B evaluation', async () => {
    const content = await readFile(REFERENCE_FIXTURE_PATH, 'utf8')
    const manifest = JSON.parse(await readFile(REFERENCE_FIXTURE_PATH.replace(/\.csv$/, '.manifest.json'), 'utf8'))
    expect(manifest.frozenBeforeDatasetComparison).toBe(true)
    expect(manifest.rows).toBeGreaterThanOrEqual(200)
    expect(manifest.holdoutRows).toBeGreaterThanOrEqual(80)
    expect(manifest.continents.length).toBeGreaterThanOrEqual(6)
    expect(manifest.sha256).toBe(createHash('sha256').update(content).digest('hex'))
    expect(manifest.sourceBasis).toContain('no GeoNames city centre or resolver output')
  })
})
