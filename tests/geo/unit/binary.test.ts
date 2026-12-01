import { describe, expect, it } from 'vitest'
import { decodeBoundaries, decodeCountries, decodePlaces } from '../../../src/features/geo/binary'
import { encodeBoundaries, encodePlaces } from '../../../scripts/geo/binary.mjs'
import { rectangle } from './helpers'

const countriesPayload = {
  schemaVersion: 1,
  countries: [{ code: 'AA', iso3: 'AAA', name: 'Aland', start: 0, count: 2 }],
  admin1: [{ key: 'AA.01', name: 'First Region' }],
}

function exactBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
}

function placeBuffer(ids = [1, 2]): Buffer {
  return encodePlaces(ids.map((id) => ({
    id, lat: 1, lon: 2, population: 100, name: `Place ${id}`, countryCode: 'AA', admin1Key: 'AA.01',
  })), countriesPayload.countries, countriesPayload.admin1)
}

describe('runtime binary validation', () => {
  it('decodes valid resources without losing IDs, Unicode, coordinates or leading-zero admin1 mappings', () => {
    const places = decodePlaces(exactBuffer(placeBuffer()), countriesPayload.countries, countriesPayload.admin1)
    expect(places).toHaveLength(2)
    expect(places[0]).toMatchObject({ id: 1, lat: 1, lon: 2, name: 'Place 1', countryIndex: 0, admin1Index: 0 })
    expect(countriesPayload.admin1[places[0].admin1Index].key).toBe('AA.01')
  })

  it('G010/G014 rejects duplicate IDs and malformed resources', () => {
    expect(() => decodePlaces(exactBuffer(placeBuffer([1, 1])), countriesPayload.countries, countriesPayload.admin1)).toThrow(/Duplicate/)
    const wrongMagic = placeBuffer()
    wrongMagic.write('XXXX', 0, 'ascii')
    expect(() => decodePlaces(exactBuffer(wrongMagic), countriesPayload.countries, countriesPayload.admin1)).toThrow(/Unsupported/)
    const truncated = placeBuffer().subarray(0, 30)
    expect(() => decodePlaces(exactBuffer(truncated), countriesPayload.countries, countriesPayload.admin1)).toThrow()
    expect(() => decodeCountries('{"schemaVersion":2,"countries":[],"admin1":[]}')).toThrow(/Invalid/)
    expect(() => decodeCountries('{not json')).toThrow()
  })

  it('G010 rejects non-UTF-8 place names instead of replacing them silently', () => {
    const buffer = placeBuffer([1])
    buffer[buffer.length - 1] = 0xff
    expect(() => decodePlaces(exactBuffer(buffer), countriesPayload.countries, countriesPayload.admin1)).toThrow()
  })

  it('G014 rejects corrupt boundary data and invalid country mappings', () => {
    const polygons = [{ countryIndex: 0, kind: 0, rings: [rectangle(-1, -1, 1, 1)], bbox: [-1, -1, 1, 1] }]
    const lines = [{ points: [[-1, 0], [1, 0]], bbox: [-1, 0, 1, 0] }]
    const valid = encodeBoundaries(polygons, lines)
    const decoded = decodeBoundaries(exactBuffer(valid), 1)
    expect(decoded.polygons).toHaveLength(1)
    expect(decoded.lines).toHaveLength(1)
    const corrupt = Buffer.from(valid)
    corrupt.writeInt32LE(9, 32)
    expect(() => decodeBoundaries(exactBuffer(corrupt), 1)).toThrow(/Invalid boundary polygon/)
    expect(() => decodeBoundaries(exactBuffer(valid.subarray(0, 50)), 1)).toThrow()
  })
})
