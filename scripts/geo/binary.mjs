export const PLACE_HEADER_BYTES = 20
export const PLACE_RECORD_BYTES = 28
export const BOUNDARY_HEADER_BYTES = 32
export const POLYGON_RECORD_BYTES = 32
export const RING_RECORD_BYTES = 8
export const LINE_RECORD_BYTES = 24
export const COORDINATE_SCALE = 1_000_000

export function encodePlaces(places, countries, admin1) {
  const encoder = new TextEncoder()
  const encodedNames = places.map((place) => encoder.encode(place.name))
  const stringsBytes = encodedNames.reduce((total, name) => total + name.byteLength, 0)
  const buffer = Buffer.alloc(PLACE_HEADER_BYTES + places.length * PLACE_RECORD_BYTES + stringsBytes)
  buffer.write('MSP1', 0, 'ascii')
  buffer.writeUInt32LE(1, 4)
  buffer.writeUInt32LE(places.length, 8)
  buffer.writeUInt32LE(PLACE_RECORD_BYTES, 12)
  buffer.writeUInt32LE(PLACE_HEADER_BYTES + places.length * PLACE_RECORD_BYTES, 16)
  const countryIndexes = new Map(countries.map((country, index) => [country.code, index]))
  const admin1Indexes = new Map(admin1.map((region, index) => [region.key, index]))
  let stringOffset = 0
  for (let index = 0; index < places.length; index += 1) {
    const place = places[index]
    const offset = PLACE_HEADER_BYTES + index * PLACE_RECORD_BYTES
    buffer.writeUInt32LE(place.id, offset)
    buffer.writeInt32LE(Math.round(place.lat * COORDINATE_SCALE), offset + 4)
    buffer.writeInt32LE(Math.round(place.lon * COORDINATE_SCALE), offset + 8)
    buffer.writeUInt32LE(place.population, offset + 12)
    buffer.writeUInt32LE(stringOffset, offset + 16)
    buffer.writeUInt32LE(encodedNames[index].byteLength, offset + 20)
    buffer.writeUInt16LE(countryIndexes.get(place.countryCode), offset + 24)
    buffer.writeUInt16LE(place.admin1Key ? admin1Indexes.get(place.admin1Key) ?? 65535 : 65535, offset + 26)
    buffer.set(encodedNames[index], PLACE_HEADER_BYTES + places.length * PLACE_RECORD_BYTES + stringOffset)
    stringOffset += encodedNames[index].byteLength
  }
  return buffer
}

export function decodePlaces(buffer) {
  const data = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  if (data.length < PLACE_HEADER_BYTES || data.toString('ascii', 0, 4) !== 'MSP1') throw new Error('Invalid places header')
  if (data.readUInt32LE(4) !== 1 || data.readUInt32LE(12) !== PLACE_RECORD_BYTES) throw new Error('Unsupported places schema')
  const count = data.readUInt32LE(8)
  const stringsOffset = data.readUInt32LE(16)
  if (stringsOffset !== PLACE_HEADER_BYTES + count * PLACE_RECORD_BYTES || stringsOffset > data.length) throw new Error('Invalid places length')
  const places = []
  for (let index = 0; index < count; index += 1) {
    const offset = PLACE_HEADER_BYTES + index * PLACE_RECORD_BYTES
    const nameOffset = data.readUInt32LE(offset + 16)
    const nameLength = data.readUInt32LE(offset + 20)
    if (stringsOffset + nameOffset + nameLength > data.length) throw new Error('Invalid place name range')
    places.push({
      id: data.readUInt32LE(offset),
      lat: data.readInt32LE(offset + 4) / COORDINATE_SCALE,
      lon: data.readInt32LE(offset + 8) / COORDINATE_SCALE,
      population: data.readUInt32LE(offset + 12),
      name: new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(stringsOffset + nameOffset, stringsOffset + nameOffset + nameLength)),
      countryIndex: data.readUInt16LE(offset + 24),
      admin1Index: data.readUInt16LE(offset + 26),
    })
  }
  return places
}

export function encodeBoundaries(polygons, lines) {
  const rings = []
  const points = []
  const polygonRecords = polygons.map((polygon) => {
    const ringOffset = rings.length
    for (const ring of polygon.rings) {
      rings.push({ pointOffset: points.length, pointCount: ring.length })
      points.push(...ring)
    }
    return { ...polygon, ringOffset }
  })
  const lineRecords = lines.map((line) => {
    const record = { pointOffset: points.length, pointCount: line.points.length, bbox: line.bbox }
    points.push(...line.points)
    return record
  })
  const size = BOUNDARY_HEADER_BYTES + polygons.length * POLYGON_RECORD_BYTES + rings.length * RING_RECORD_BYTES + lines.length * LINE_RECORD_BYTES + points.length * 8
  const buffer = Buffer.alloc(size)
  buffer.write('MSB1', 0, 'ascii')
  buffer.writeUInt32LE(1, 4)
  buffer.writeUInt32LE(polygons.length, 8)
  buffer.writeUInt32LE(rings.length, 12)
  buffer.writeUInt32LE(lines.length, 16)
  buffer.writeUInt32LE(points.length, 20)
  buffer.writeUInt32LE(BOUNDARY_HEADER_BYTES + polygons.length * POLYGON_RECORD_BYTES + rings.length * RING_RECORD_BYTES + lines.length * LINE_RECORD_BYTES, 24)
  const ringsOffset = BOUNDARY_HEADER_BYTES + polygons.length * POLYGON_RECORD_BYTES
  const linesOffset = ringsOffset + rings.length * RING_RECORD_BYTES
  const pointsOffset = linesOffset + lines.length * LINE_RECORD_BYTES
  for (let index = 0; index < polygonRecords.length; index += 1) {
    const polygon = polygonRecords[index]
    const offset = BOUNDARY_HEADER_BYTES + index * POLYGON_RECORD_BYTES
    buffer.writeInt32LE(polygon.countryIndex, offset)
    buffer.writeUInt32LE(polygon.ringOffset, offset + 4)
    buffer.writeUInt32LE(polygon.rings.length, offset + 8)
    for (let axis = 0; axis < 4; axis += 1) buffer.writeInt32LE(Math.round(polygon.bbox[axis] * COORDINATE_SCALE), offset + 12 + axis * 4)
    buffer.writeUInt32LE(polygon.kind, offset + 28)
  }
  for (let index = 0; index < rings.length; index += 1) {
    const offset = ringsOffset + index * RING_RECORD_BYTES
    buffer.writeUInt32LE(rings[index].pointOffset, offset)
    buffer.writeUInt32LE(rings[index].pointCount, offset + 4)
  }
  for (let index = 0; index < lineRecords.length; index += 1) {
    const line = lineRecords[index]
    const offset = linesOffset + index * LINE_RECORD_BYTES
    buffer.writeUInt32LE(line.pointOffset, offset)
    buffer.writeUInt32LE(line.pointCount, offset + 4)
    for (let axis = 0; axis < 4; axis += 1) buffer.writeInt32LE(Math.round(line.bbox[axis] * COORDINATE_SCALE), offset + 8 + axis * 4)
  }
  for (let index = 0; index < points.length; index += 1) {
    buffer.writeInt32LE(Math.round(points[index][0] * COORDINATE_SCALE), pointsOffset + index * 8)
    buffer.writeInt32LE(Math.round(points[index][1] * COORDINATE_SCALE), pointsOffset + index * 8 + 4)
  }
  return buffer
}

export function decodeBoundaries(buffer) {
  const data = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  if (data.length < BOUNDARY_HEADER_BYTES || data.toString('ascii', 0, 4) !== 'MSB1') throw new Error('Invalid boundaries header')
  if (data.readUInt32LE(4) !== 1) throw new Error('Unsupported boundaries schema')
  const polygonCount = data.readUInt32LE(8)
  const ringCount = data.readUInt32LE(12)
  const lineCount = data.readUInt32LE(16)
  const pointCount = data.readUInt32LE(20)
  const pointsOffset = data.readUInt32LE(24)
  const ringsOffset = BOUNDARY_HEADER_BYTES + polygonCount * POLYGON_RECORD_BYTES
  const linesOffset = ringsOffset + ringCount * RING_RECORD_BYTES
  if (pointsOffset !== linesOffset + lineCount * LINE_RECORD_BYTES || pointsOffset + pointCount * 8 !== data.length) throw new Error('Invalid boundaries length')
  const polygons = []
  for (let index = 0; index < polygonCount; index += 1) {
    const offset = BOUNDARY_HEADER_BYTES + index * POLYGON_RECORD_BYTES
    const ringOffset = data.readUInt32LE(offset + 4)
    const polygonRingCount = data.readUInt32LE(offset + 8)
    const rings = []
    for (let ringIndex = 0; ringIndex < polygonRingCount; ringIndex += 1) {
      const ringPosition = ringsOffset + (ringOffset + ringIndex) * RING_RECORD_BYTES
      if (ringPosition + RING_RECORD_BYTES > linesOffset) throw new Error('Invalid ring range')
      const pointOffset = data.readUInt32LE(ringPosition)
      const count = data.readUInt32LE(ringPosition + 4)
      if (pointOffset + count > pointCount || count < 4) throw new Error('Invalid polygon point range')
      const ring = []
      for (let point = 0; point < count; point += 1) {
        const position = pointsOffset + (pointOffset + point) * 8
        ring.push([data.readInt32LE(position) / COORDINATE_SCALE, data.readInt32LE(position + 4) / COORDINATE_SCALE])
      }
      rings.push(ring)
    }
    polygons.push({
      countryIndex: data.readInt32LE(offset),
      kind: data.readUInt32LE(offset + 28),
      bbox: [0, 1, 2, 3].map((axis) => data.readInt32LE(offset + 12 + axis * 4) / COORDINATE_SCALE),
      rings,
    })
  }
  const lines = []
  for (let index = 0; index < lineCount; index += 1) {
    const offset = linesOffset + index * LINE_RECORD_BYTES
    const pointOffset = data.readUInt32LE(offset)
    const count = data.readUInt32LE(offset + 4)
    if (pointOffset + count > pointCount || count < 2) throw new Error('Invalid line point range')
    const points = []
    for (let point = 0; point < count; point += 1) {
      const position = pointsOffset + (pointOffset + point) * 8
      points.push([data.readInt32LE(position) / COORDINATE_SCALE, data.readInt32LE(position + 4) / COORDINATE_SCALE])
    }
    lines.push({ bbox: [0, 1, 2, 3].map((axis) => data.readInt32LE(offset + 8 + axis * 4) / COORDINATE_SCALE), points })
  }
  return { polygons, lines }
}
