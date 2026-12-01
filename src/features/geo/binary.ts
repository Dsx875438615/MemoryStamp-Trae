import type { Admin1Record, BoundaryData, BoundaryLine, BoundaryPolygon, CountryPayload, CountryRecord, PlaceRecord } from './types'

const PLACE_HEADER_BYTES = 20
const PLACE_RECORD_BYTES = 28
const BOUNDARY_HEADER_BYTES = 32
const POLYGON_RECORD_BYTES = 32
const RING_RECORD_BYTES = 8
const LINE_RECORD_BYTES = 24
const COORDINATE_SCALE = 1_000_000

function requireRange(view: DataView, offset: number, bytes: number): void {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(bytes) || offset < 0 || bytes < 0 || offset + bytes > view.byteLength) {
    throw new Error('Invalid binary range')
  }
}

export function decodeCountries(text: string): CountryPayload {
  const payload = JSON.parse(text) as CountryPayload
  if (payload.schemaVersion !== 1 || !Array.isArray(payload.countries) || !Array.isArray(payload.admin1)) throw new Error('Invalid country payload')
  const codes = new Set<string>()
  for (const country of payload.countries) {
    if (!country || typeof country.code !== 'string' || typeof country.name !== 'string'
      || !Number.isSafeInteger(country.start) || !Number.isSafeInteger(country.count)
      || country.start < 0 || country.count < 0 || codes.has(country.code)) throw new Error('Invalid country record')
    codes.add(country.code)
  }
  for (const region of payload.admin1) {
    if (!region || typeof region.key !== 'string' || (region.name !== null && typeof region.name !== 'string')) throw new Error('Invalid admin1 record')
  }
  return payload
}

export function decodePlaces(buffer: ArrayBuffer, countries: CountryRecord[], admin1: Admin1Record[]): PlaceRecord[] {
  const view = new DataView(buffer)
  requireRange(view, 0, PLACE_HEADER_BYTES)
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))
  if (magic !== 'MSP1' || view.getUint32(4, true) !== 1 || view.getUint32(12, true) !== PLACE_RECORD_BYTES) throw new Error('Unsupported places resource')
  const count = view.getUint32(8, true)
  const stringsOffset = view.getUint32(16, true)
  if (stringsOffset !== PLACE_HEADER_BYTES + count * PLACE_RECORD_BYTES) throw new Error('Invalid places resource length')
  requireRange(view, stringsOffset, 0)
  const bytes = new Uint8Array(buffer)
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const places: PlaceRecord[] = new Array(count)
  const ids = new Set<number>()
  for (let index = 0; index < count; index += 1) {
    const offset = PLACE_HEADER_BYTES + index * PLACE_RECORD_BYTES
    requireRange(view, offset, PLACE_RECORD_BYTES)
    const id = view.getUint32(offset, true)
    if (id === 0 || ids.has(id)) throw new Error('Duplicate or invalid geonameId')
    ids.add(id)
    const lat = view.getInt32(offset + 4, true) / COORDINATE_SCALE
    const lon = view.getInt32(offset + 8, true) / COORDINATE_SCALE
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) throw new Error('Invalid place coordinate')
    const nameOffset = view.getUint32(offset + 16, true)
    const nameLength = view.getUint32(offset + 20, true)
    requireRange(view, stringsOffset + nameOffset, nameLength)
    const name = decoder.decode(bytes.subarray(stringsOffset + nameOffset, stringsOffset + nameOffset + nameLength)).trim()
    if (!name) throw new Error('Missing place name')
    const countryIndex = view.getUint16(offset + 24, true)
    const admin1Index = view.getUint16(offset + 26, true)
    if (!countries[countryIndex] || (admin1Index !== 65535 && !admin1[admin1Index])) throw new Error('Invalid place mapping')
    places[index] = {
      id, lat, lon,
      population: view.getUint32(offset + 12, true),
      name, countryIndex, admin1Index,
    }
  }
  return places
}

export function decodeBoundaries(buffer: ArrayBuffer, countryCount: number): BoundaryData {
  const view = new DataView(buffer)
  requireRange(view, 0, BOUNDARY_HEADER_BYTES)
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))
  if (magic !== 'MSB1' || view.getUint32(4, true) !== 1) throw new Error('Unsupported boundaries resource')
  const polygonCount = view.getUint32(8, true)
  const ringCount = view.getUint32(12, true)
  const lineCount = view.getUint32(16, true)
  const pointCount = view.getUint32(20, true)
  const pointsOffset = view.getUint32(24, true)
  const ringsOffset = BOUNDARY_HEADER_BYTES + polygonCount * POLYGON_RECORD_BYTES
  const linesOffset = ringsOffset + ringCount * RING_RECORD_BYTES
  if (polygonCount === 0 || lineCount === 0 || pointCount === 0
    || pointsOffset !== linesOffset + lineCount * LINE_RECORD_BYTES
    || pointsOffset % 4 !== 0) throw new Error('Invalid boundaries layout')
  requireRange(view, pointsOffset, pointCount * 8)
  if (pointsOffset + pointCount * 8 !== buffer.byteLength) throw new Error('Unexpected boundaries trailing data')
  const polygons: BoundaryPolygon[] = new Array(polygonCount)
  for (let index = 0; index < polygonCount; index += 1) {
    const offset = BOUNDARY_HEADER_BYTES + index * POLYGON_RECORD_BYTES
    const countryIndex = view.getInt32(offset, true)
    const ringOffset = view.getUint32(offset + 4, true)
    const ringCountForPolygon = view.getUint32(offset + 8, true)
    const kind = view.getUint32(offset + 28, true)
    if ((kind !== 0 && kind !== 1) || (kind === 0 && (countryIndex < 0 || countryIndex >= countryCount))
      || (kind === 1 && countryIndex !== -1) || ringCountForPolygon === 0
      || ringOffset + ringCountForPolygon > ringCount) throw new Error('Invalid boundary polygon')
    polygons[index] = {
      countryIndex, ringOffset, ringCount: ringCountForPolygon, kind,
      bbox: [
        view.getInt32(offset + 12, true) / COORDINATE_SCALE,
        view.getInt32(offset + 16, true) / COORDINATE_SCALE,
        view.getInt32(offset + 20, true) / COORDINATE_SCALE,
        view.getInt32(offset + 24, true) / COORDINATE_SCALE,
      ],
    }
  }
  const rings = new Uint32Array(ringCount * 2)
  for (let index = 0; index < ringCount; index += 1) {
    const offset = ringsOffset + index * RING_RECORD_BYTES
    const pointOffset = view.getUint32(offset, true)
    const count = view.getUint32(offset + 4, true)
    if (count < 4 || pointOffset + count > pointCount) throw new Error('Invalid boundary ring')
    rings[index * 2] = pointOffset
    rings[index * 2 + 1] = count
  }
  const lines: BoundaryLine[] = new Array(lineCount)
  for (let index = 0; index < lineCount; index += 1) {
    const offset = linesOffset + index * LINE_RECORD_BYTES
    const pointOffset = view.getUint32(offset, true)
    const count = view.getUint32(offset + 4, true)
    if (count < 2 || pointOffset + count > pointCount) throw new Error('Invalid boundary line')
    lines[index] = {
      pointOffset, pointCount: count,
      bbox: [
        view.getInt32(offset + 8, true) / COORDINATE_SCALE,
        view.getInt32(offset + 12, true) / COORDINATE_SCALE,
        view.getInt32(offset + 16, true) / COORDINATE_SCALE,
        view.getInt32(offset + 20, true) / COORDINATE_SCALE,
      ],
    }
  }
  const points = new Int32Array(buffer, pointsOffset, pointCount * 2)
  return { polygons, rings, lines, points }
}
