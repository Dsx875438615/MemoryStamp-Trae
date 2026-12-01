import { describe, expect, it } from 'vitest'
import { GeoResolver } from '../../../src/features/geo/resolve'
import { haversineDistanceKm } from '../../../src/features/geo/distance'
import { distanceToLandBoundaryKm } from '../../../src/features/geo/boundaries'
import { validateGps } from '../../../src/features/geo/rules'
import { latitudeDegreesForDistance, makeBoundaries, makeDataset, rectangle } from './helpers'

describe('GPS validation and deterministic queries', () => {
  it('G002/G003 distinguishes missing and invalid values without coercing strings', () => {
    expect(validateGps(undefined, 1)).toMatchObject({ status: 'missing_gps' })
    expect(validateGps(1, null)).toMatchObject({ status: 'missing_gps' })
    for (const [lat, lon] of [[NaN, 0], [Infinity, 0], ['', 0], ['1', 0], [91, 0], [181, 0], [-91, 0], [-181, 0]]) {
      expect(validateGps(lat, lon)).toMatchObject({ status: 'invalid_gps' })
    }
  })

  it('G004 accepts zero and extreme values but blocks the (0,0) placeholder', () => {
    expect(validateGps(0, 1)).toEqual({ lat: 0, lon: 1 })
    expect(validateGps(1, 0)).toEqual({ lat: 1, lon: 0 })
    expect(validateGps(90, 180)).toEqual({ lat: 90, lon: 180 })
    expect(validateGps(-90, -180)).toEqual({ lat: -90, lon: -180 })
    expect(validateGps(0, 0)).toMatchObject({ status: 'needs_confirmation', reasonCode: 'zero_zero_placeholder' })
  })

  it('G005 handles the antimeridian and applies distance/population/ID tie-breaks', () => {
    expect(haversineDistanceKm(0, 179.9, 0, -179.9)).toBeCloseTo(22.2398, 2)
    const dataset = makeDataset({ places: [
      { id: 30, lat: 1, lon: 1, name: 'Low population', population: 10 },
      { id: 20, lat: 1, lon: 1, name: 'High population B', population: 100 },
      { id: 10, lat: 1, lon: 1, name: 'High population A', population: 100 },
    ] })
    const resolver = new GeoResolver(dataset)
    const indexed = resolver.nearestForCountry(0, 1, 1)
    const naive = resolver.nearestForCountry(0, 1, 1, true)
    expect(indexed.map((item) => item.place.id)).toEqual([10, 20, 30])
    expect(indexed.map((item) => item.place.id)).toEqual(naive.map((item) => item.place.id))
  })

  it.each([14.999, 15, 15.001])('G007 applies the inclusive 15 km rule at %s km', (distance) => {
    const lat = 1
    const dataset = makeDataset({ places: [{ id: 1, lat: lat + latitudeDegreesForDistance(distance), lon: 0, name: 'Threshold', population: 600000 }] })
    const result = new GeoResolver(dataset).resolve(lat, 0, false)
    if (distance <= 15) expect(result).toMatchObject({ status: 'suggested', candidate: { geonameId: 1 } })
    else expect(result).toMatchObject({ status: 'needs_confirmation', reasonCode: 'no_nearby_city' })
  })

  it('G010 needs confirmation instead of labelling a distant small settlement', () => {
    const lat = 1
    const dataset = makeDataset({ places: [{ id: 1, lat: lat + latitudeDegreesForDistance(9), lon: 0, name: 'Small Town', population: 30000 }] })
    expect(new GeoResolver(dataset).resolve(lat, 0, false)).toMatchObject({ status: 'needs_confirmation', reasonCode: 'distant_small_settlement', candidate: { geonameId: 1 } })
    const near = makeDataset({ places: [{ id: 1, lat: lat + latitudeDegreesForDistance(4), lon: 0, name: 'Small Town', population: 30000 }] })
    expect(new GeoResolver(near).resolve(lat, 0, false)).toMatchObject({ status: 'suggested', candidate: { geonameId: 1 } })
  })

  it.each([4.999, 5, 5.001])('G008 applies the inclusive border buffer at %s km', (distance) => {
    const lon = 10 - latitudeDegreesForDistance(distance)
    const boundaries = makeBoundaries([
      { countryIndex: 0, rings: [rectangle(-20, -20, 10, 20)] },
      { countryIndex: 1, rings: [rectangle(10, -20, 20, 20)] },
    ], [{ points: [[10, -20], [10, 20]] }])
    const dataset = makeDataset({ places: [{ id: 1, lat: 0, lon, name: 'Border Town', population: 600000 }], boundaries })
    expect(distanceToLandBoundaryKm(boundaries, lon, 0, 5)).toBeCloseTo(distance, 2)
    const result = new GeoResolver(dataset).resolve(0, lon, false)
    if (distance <= 5) expect(result).toMatchObject({ status: 'needs_confirmation', reasonCode: 'border_buffer' })
    else expect(result).toMatchObject({ status: 'suggested', candidate: { geonameId: 1 } })
  })

  it.each([4.999, 5, 5.001])('G008 applies the inclusive competing-country gap at %s km', (distance) => {
    const dataset = makeDataset({ places: [
      { id: 100, lat: 1, lon: 1, name: 'Domestic', countryIndex: 0 },
      { id: 200, lat: 1 + latitudeDegreesForDistance(distance), lon: 1, name: 'Foreign', countryIndex: 1 },
    ] })
    const result = new GeoResolver(dataset).resolve(1, 1, false)
    if (distance <= 5) expect(result).toMatchObject({ status: 'needs_confirmation', reasonCode: 'competing_country' })
    else expect(result).toMatchObject({ status: 'suggested', candidate: { geonameId: 100 } })
  })

  it('G009 finds the nearest domestic place even when all global nearest places are foreign', () => {
    const dataset = makeDataset({ places: [
      { id: 100, lat: 1 + latitudeDegreesForDistance(10), lon: 1, name: 'Domestic', countryIndex: 0, population: 600000 },
      { id: 201, lat: 1.01, lon: 1, name: 'Foreign 1', countryIndex: 1 },
      { id: 202, lat: 1.02, lon: 1, name: 'Foreign 2', countryIndex: 1 },
      { id: 203, lat: 1.03, lon: 1, name: 'Foreign 3', countryIndex: 1 },
    ] })
    const resolver = new GeoResolver(dataset)
    expect(resolver.nearestForCountry(0, 1, 1)[0].place.id).toBe(100)
    expect(resolver.resolve(1, 1, false)).toMatchObject({ status: 'needs_confirmation', reasonCode: 'competing_country', candidate: { geonameId: 100, countryCode: 'AA' } })
  })

  it('G015 reuses only exact coordinate/data/rule cache entries', () => {
    const resolver = new GeoResolver(makeDataset())
    const first = resolver.resolve(0.01, 0.01)
    expect(resolver.resolve(0.01, 0.01)).toBe(first)
    expect(resolver.cacheSize).toBe(1)
    resolver.resolve(0.02, 0.02)
    expect(resolver.cacheSize).toBe(2)
    resolver.clearCache()
    expect(resolver.cacheSize).toBe(0)
    const otherData = new GeoResolver({ ...makeDataset(), version: 'other-data' })
    const otherRules = new GeoResolver({ ...makeDataset(), rulesVersion: 'other-rules' })
    expect(otherData.resolve(0.01, 0.01).datasetVersion).toBe('other-data')
    expect(otherRules.resolve(0.01, 0.01).rulesVersion).toBe('other-rules')
  })
})
