import { haversineDistanceKm, wrappedLongitudeDelta } from './distance'
import type { BoundaryData, BoundaryPolygon } from './types'

const SCALE = 1_000_000
const BOUNDARY_EPSILON_DEGREES = 1e-8

export type RingLocation = 0 | 1 | 2

function pointOnUnwrappedSegment(lon: number, lat: number, lon1: number, lat1: number, lon2: number, lat2: number): boolean {
  const dx = lon2 - lon1
  const dy = lat2 - lat1
  const px = lon - lon1
  const py = lat - lat1
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(px, py) <= BOUNDARY_EPSILON_DEGREES
  const t = (px * dx + py * dy) / lengthSquared
  if (t < -BOUNDARY_EPSILON_DEGREES || t > 1 + BOUNDARY_EPSILON_DEGREES) return false
  const clamped = Math.max(0, Math.min(1, t))
  return Math.hypot(px - clamped * dx, py - clamped * dy) <= BOUNDARY_EPSILON_DEGREES
}

function pointInUnwrappedRing(points: Int32Array, pointOffset: number, pointCount: number, lon: number, lat: number, firstLon: number): RingLocation {
  let inside = false
  let previousRawLon = firstLon
  let previousLon = firstLon
  let previousLat = points[(pointOffset * 2) + 1] / SCALE
  for (let index = 1; index < pointCount; index += 1) {
    const position = (pointOffset + index) * 2
    const rawLon = points[position] / SCALE
    const currentLat = points[position + 1] / SCALE
    const currentLon = previousLon + wrappedLongitudeDelta(rawLon, previousRawLon)
    if (pointOnUnwrappedSegment(lon, lat, previousLon, previousLat, currentLon, currentLat)) return 2
    if ((previousLat > lat) !== (currentLat > lat)) {
      const intersectionLon = previousLon + (currentLon - previousLon) * (lat - previousLat) / (currentLat - previousLat)
      if (lon < intersectionLon) inside = !inside
    }
    previousRawLon = rawLon
    previousLon = currentLon
    previousLat = currentLat
  }
  return inside ? 1 : 0
}

export function pointInRing(points: Int32Array, pointOffset: number, pointCount: number, lon: number, lat: number): RingLocation {
  const firstLon = points[pointOffset * 2] / SCALE
  const unwrappedLon = firstLon + wrappedLongitudeDelta(lon, firstLon)
  for (const shift of [0, -360, 360]) {
    const location = pointInUnwrappedRing(points, pointOffset, pointCount, unwrappedLon + shift, lat, firstLon)
    if (location !== 0) return location
  }
  return 0
}

function bboxContains(polygon: BoundaryPolygon, lon: number, lat: number): boolean {
  const [minLon, minLat, maxLon, maxLat] = polygon.bbox
  const crossesAntimeridian = maxLon - minLon > 180
  return (crossesAntimeridian || (lon >= minLon && lon <= maxLon)) && lat >= minLat && lat <= maxLat
}

function polygonLocation(data: BoundaryData, polygon: BoundaryPolygon, lon: number, lat: number): RingLocation {
  if (!bboxContains(polygon, lon, lat)) return 0
  const firstPointOffset = data.rings[polygon.ringOffset * 2]
  const firstPointCount = data.rings[polygon.ringOffset * 2 + 1]
  const outer = pointInRing(data.points, firstPointOffset, firstPointCount, lon, lat)
  if (outer !== 1) return outer
  for (let index = 1; index < polygon.ringCount; index += 1) {
    const pointOffset = data.rings[(polygon.ringOffset + index) * 2]
    const pointCount = data.rings[(polygon.ringOffset + index) * 2 + 1]
    const hole = pointInRing(data.points, pointOffset, pointCount, lon, lat)
    if (hole === 2) return 2
    if (hole === 1) return 0
  }
  return 1
}

export type CountryLocation = {
  kind: 'country' | 'ocean' | 'disputed' | 'ambiguous' | 'boundary'
  countryIndex?: number
}

export function locateCountry(data: BoundaryData, lon: number, lat: number): CountryLocation {
  let onBoundary = false
  const containing = new Set<number>()
  for (const polygon of data.polygons) {
    const location = polygonLocation(data, polygon, lon, lat)
    if (location === 0) continue
    if (polygon.kind === 1) return { kind: 'disputed' }
    if (location === 2) onBoundary = true
    else containing.add(polygon.countryIndex)
  }
  if (containing.size > 1) return { kind: 'ambiguous' }
  if (onBoundary) return { kind: 'boundary' }
  if (containing.size === 1) return { kind: 'country', countryIndex: [...containing][0] }
  return { kind: 'ocean' }
}

function longitudeDistanceToBbox(lon: number, minLon: number, maxLon: number): number {
  if (maxLon - minLon > 180 || (lon >= minLon && lon <= maxLon)) return 0
  return Math.min(Math.abs(wrappedLongitudeDelta(lon, minLon)), Math.abs(wrappedLongitudeDelta(lon, maxLon)))
}

export function distanceToLandBoundaryKm(data: BoundaryData, lon: number, lat: number, maximumKm: number): number {
  let minimum = Infinity
  const degreesToKm = 6371.0088 * Math.PI / 180
  const longitudeScale = degreesToKm * Math.max(1e-6, Math.abs(Math.cos(lat * Math.PI / 180)))
  const paddingDistanceKm = maximumKm + 1
  const latitudePadding = paddingDistanceKm / degreesToKm
  const longitudePadding = paddingDistanceKm / longitudeScale
  for (const line of data.lines) {
    const [minLon, minLat, maxLon, maxLat] = line.bbox
    if (lat < minLat - latitudePadding - BOUNDARY_EPSILON_DEGREES || lat > maxLat + latitudePadding + BOUNDARY_EPSILON_DEGREES
      || longitudeDistanceToBbox(lon, minLon, maxLon) > longitudePadding + BOUNDARY_EPSILON_DEGREES) continue
    for (let index = 0; index < line.pointCount - 1; index += 1) {
      const a = (line.pointOffset + index) * 2
      const b = a + 2
      const lon1 = data.points[a] / SCALE
      const lat1 = data.points[a + 1] / SCALE
      const lon2 = data.points[b] / SCALE
      const lat2 = data.points[b + 1] / SCALE
      const x1 = wrappedLongitudeDelta(lon1, lon) * longitudeScale
      const y1 = (lat1 - lat) * degreesToKm
      const x2 = wrappedLongitudeDelta(lon2, lon) * longitudeScale
      const y2 = (lat2 - lat) * degreesToKm
      const dx = x2 - x1
      const dy = y2 - y1
      const lengthSquared = dx * dx + dy * dy
      const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / lengthSquared))
      const projected = Math.hypot(x1 + t * dx, y1 + t * dy)
      const vertices = Math.min(haversineDistanceKm(lat, lon, lat1, lon1), haversineDistanceKm(lat, lon, lat2, lon2))
      minimum = Math.min(minimum, projected, vertices)
      if (minimum <= maximumKm) return minimum
    }
  }
  return minimum
}
