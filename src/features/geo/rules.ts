import type { GeoResult, GeoRules } from './types'

export const DEFAULT_GEO_RULES: Readonly<GeoRules> = Object.freeze({
  maxCityDistanceKm: 15,
  borderBufferKm: 5,
  competingCountryGapKm: 5,
  candidateLimit: 3,
  urbanRadiusFloorKm: 5,
  urbanRadiusReferencePopulation: 500000,
})

export const DISTANCE_COMPARISON_EPSILON_KM = 1e-9

export function withinDistanceKm(distance: number, maximum: number): boolean {
  return distance <= maximum + DISTANCE_COMPARISON_EPSILON_KM
}

export function validateGps(lat: unknown, lon: unknown): GeoResult | { lat: number; lon: number } {
  if (lat === undefined || lat === null || lon === undefined || lon === null) {
    return { status: 'missing_gps', reasonCode: 'missing_coordinate' }
  }
  if (typeof lat !== 'number' || typeof lon !== 'number'
    || !Number.isFinite(lat) || !Number.isFinite(lon)
    || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return { status: 'invalid_gps', reasonCode: 'invalid_coordinate' }
  }
  if (lat === 0 && lon === 0) return { status: 'needs_confirmation', reasonCode: 'zero_zero_placeholder' }
  return { lat, lon }
}
