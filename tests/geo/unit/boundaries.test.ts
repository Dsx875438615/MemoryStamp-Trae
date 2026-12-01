import { describe, expect, it } from 'vitest'
import { distanceToLandBoundaryKm, locateCountry, pointInRing } from '../../../src/features/geo/boundaries'
import { GeoResolver } from '../../../src/features/geo/resolve'
import { makeBoundaries, makeDataset, rectangle } from './helpers'

describe('synthetic boundary geometry', () => {
  it('G006 distinguishes land, ocean, holes, islands, multipolygons and exact boundaries', () => {
    const data = makeBoundaries([
      { countryIndex: 0, rings: [rectangle(-10, -10, 10, 10), rectangle(-2, -2, 2, 2)] },
      { countryIndex: 0, rings: [rectangle(20, -5, 25, 5)] },
      { countryIndex: 0, rings: [rectangle(30, -5, 35, 5)] },
    ])
    expect(locateCountry(data, 5, 0)).toEqual({ kind: 'country', countryIndex: 0 })
    expect(locateCountry(data, 0, 0)).toEqual({ kind: 'ocean' })
    expect(locateCountry(data, 22, 0)).toEqual({ kind: 'country', countryIndex: 0 })
    expect(locateCountry(data, 32, 0)).toEqual({ kind: 'country', countryIndex: 0 })
    expect(locateCountry(data, 15, 0)).toEqual({ kind: 'ocean' })
    expect(locateCountry(data, 50, 0)).toEqual({ kind: 'ocean' })
    expect(locateCountry(data, 10, 0)).toEqual({ kind: 'boundary' })
    expect(locateCountry(data, 2, 0)).toEqual({ kind: 'boundary' })
    const points = new Int32Array([-1e6, -1e6, 1e6, -1e6, 1e6, 1e6, -1e6, 1e6, -1e6, -1e6])
    expect(pointInRing(points, 0, 5, 0, 0)).toBe(1)
    expect(pointInRing(points, 0, 5, 1, 0)).toBe(2)
    expect(pointInRing(points, 0, 5, 2, 0)).toBe(0)
  })

  it('G006 fails conservatively for disputed and overlapping country polygons', () => {
    const disputed = makeBoundaries([
      { countryIndex: 0, rings: [rectangle(-10, -10, 10, 10)] },
      { countryIndex: -1, kind: 1, rings: [rectangle(-2, -2, 2, 2)] },
    ])
    expect(locateCountry(disputed, 0, 0)).toEqual({ kind: 'disputed' })
    const overlapping = makeBoundaries([
      { countryIndex: 0, rings: [rectangle(-10, -10, 10, 10)] },
      { countryIndex: 1, rings: [rectangle(-10, -10, 10, 10)] },
    ])
    expect(locateCountry(overlapping, 0, 0)).toEqual({ kind: 'ambiguous' })
  })

  it('G005/G008 measures short segments correctly across the antimeridian', () => {
    const data = makeBoundaries([], [{ points: [[-179.999, -1], [-179.999, 1]] }])
    expect(distanceToLandBoundaryKm(data, 179.999, 0, 5)).toBeLessThan(0.25)
    expect(distanceToLandBoundaryKm(data, 179.9, 0, 5)).toBeGreaterThan(5)
  })

  it('G008 retains the five-kilometre boundary search radius at high latitudes', () => {
    const lines = [{ points: [[10, 65], [10, 75]] as [number, number][] }]
    const data = makeBoundaries([], lines)
    for (const distance of [4.999, 5, 5.001]) {
      const lon = 10 - distance / (6371.0088 * Math.PI / 180 * Math.cos(70 * Math.PI / 180))
      const actual = distanceToLandBoundaryKm(data, lon, 70, 5)
      const dataset = makeDataset({
        places: [{ id: 1, lat: 70, lon, name: 'Arctic Border Town' }],
        boundaries: makeBoundaries([
          { countryIndex: 0, rings: [rectangle(-20, 60, 10, 80)] },
          { countryIndex: 1, rings: [rectangle(10, 60, 20, 80)] },
        ], lines),
      })
      const result = new GeoResolver(dataset).resolve(70, lon, false)
      if (distance <= 5) {
        expect(actual).toBeLessThanOrEqual(5 + 1e-9)
        expect(actual).toBeCloseTo(distance, 1)
        expect(result).toMatchObject({ status: 'needs_confirmation', reasonCode: 'border_buffer' })
      } else {
        expect(actual).toBeGreaterThan(5)
        expect(result).toMatchObject({ status: 'suggested', candidate: { geonameId: 1 } })
      }
    }
  })

  it('G005/G006 classifies antimeridian polygons and holes without covering unrelated longitudes', () => {
    const crossing = [
      [179, -10], [-179, -10], [-179, 10], [179, 10], [179, -10],
    ] as [number, number][]
    const hole = [
      [179.4, -2], [-179.4, -2], [-179.4, 2], [179.4, 2], [179.4, -2],
    ] as [number, number][]
    const data = makeBoundaries([{ countryIndex: 0, rings: [crossing, hole] }])
    expect(locateCountry(data, 179.8, 5)).toEqual({ kind: 'country', countryIndex: 0 })
    expect(locateCountry(data, -179.8, 5)).toEqual({ kind: 'country', countryIndex: 0 })
    expect(locateCountry(data, 0, 0)).toEqual({ kind: 'ocean' })
    expect(locateCountry(data, 180, 0)).toEqual({ kind: 'ocean' })
    expect(locateCountry(data, 179, 5)).toEqual({ kind: 'boundary' })
    expect(locateCountry(data, -179.4, 0)).toEqual({ kind: 'boundary' })
  })
})
