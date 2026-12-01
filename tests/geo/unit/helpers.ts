import type { BoundaryData, BoundaryPolygon, CountryRecord, GeoDataset, PlaceRecord } from '../../../src/features/geo/types'

type RingInput = [number, number][]
type PolygonInput = { countryIndex: number; kind?: 0 | 1; rings: RingInput[]; bbox?: [number, number, number, number] }
type LineInput = { points: RingInput; bbox?: [number, number, number, number] }

function bbox(points: RingInput): [number, number, number, number] {
  return [
    Math.min(...points.map((point) => point[0])), Math.min(...points.map((point) => point[1])),
    Math.max(...points.map((point) => point[0])), Math.max(...points.map((point) => point[1])),
  ]
}

export function rectangle(minLon: number, minLat: number, maxLon: number, maxLat: number): RingInput {
  return [[minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat]]
}

export function makeBoundaries(polygonsInput: PolygonInput[], linesInput: LineInput[] = []): BoundaryData {
  const polygons: BoundaryPolygon[] = []
  const ringValues: number[] = []
  const coordinates: number[] = []
  let pointOffset = 0
  for (const input of polygonsInput) {
    const ringOffset = ringValues.length / 2
    for (const inputRing of input.rings) {
      const ring = inputRing[0][0] === inputRing.at(-1)![0] && inputRing[0][1] === inputRing.at(-1)![1]
        ? inputRing : [...inputRing, inputRing[0]]
      ringValues.push(pointOffset, ring.length)
      for (const [lon, lat] of ring) coordinates.push(Math.round(lon * 1e6), Math.round(lat * 1e6))
      pointOffset += ring.length
    }
    polygons.push({ countryIndex: input.countryIndex, kind: input.kind ?? 0, ringOffset, ringCount: input.rings.length, bbox: input.bbox ?? bbox(input.rings[0]) })
  }
  const lines = linesInput.map((line) => {
    const record = { pointOffset, pointCount: line.points.length, bbox: line.bbox ?? bbox(line.points) }
    for (const [lon, lat] of line.points) coordinates.push(Math.round(lon * 1e6), Math.round(lat * 1e6))
    pointOffset += line.points.length
    return record
  })
  return { polygons, rings: new Uint32Array(ringValues), lines, points: new Int32Array(coordinates) }
}

export function makeDataset(options: {
  places?: Array<{ id: number; lat: number; lon: number; name: string; countryIndex?: number; population?: number; admin1Index?: number }>
  countries?: CountryRecord[]
  boundaries?: BoundaryData
} = {}): GeoDataset {
  const countries = options.countries ?? [
    { code: 'AA', iso3: 'AAA', name: 'Aland', start: 0, count: 0 },
    { code: 'BB', iso3: 'BBB', name: 'Bland', start: 0, count: 0 },
  ]
  const places: PlaceRecord[] = (options.places ?? [{ id: 1, lat: 0, lon: 0, name: 'Central City' }]).map((place) => ({
    ...place,
    countryIndex: place.countryIndex ?? 0,
    population: place.population ?? 1000,
    admin1Index: place.admin1Index ?? 65535,
  })).sort((a, b) => a.countryIndex - b.countryIndex || a.id - b.id)
  for (const country of countries) { country.start = 0; country.count = 0 }
  places.forEach((place, index) => {
    const country = countries[place.countryIndex]
    if (country.count === 0) country.start = index
    country.count += 1
  })
  return {
    version: 'synthetic-v1', rulesVersion: 'rules-v1', places, countries,
    admin1: [{ key: 'AA.01', name: 'First Region' }],
    boundaries: options.boundaries ?? makeBoundaries([
      { countryIndex: 0, rings: [rectangle(-20, -20, 10, 20)] },
      { countryIndex: 1, rings: [rectangle(10, -20, 20, 20)] },
    ]),
  }
}

export function latitudeDegreesForDistance(km: number): number {
  return km / 6371.0088 * 180 / Math.PI
}
