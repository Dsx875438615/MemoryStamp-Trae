import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { validateGps } from '../../../src/features/geo/rules'

function fixtureValue(token: string): unknown {
  if (token === 'undefined') return undefined
  if (token === 'null') return null
  if (token === 'NaN') return NaN
  if (token === 'Infinity') return Infinity
  if (token === '-Infinity') return -Infinity
  if (token === 'empty') return ''
  if (token === 'whitespace') return '   '
  if (token === 'text') return 'not-a-number'
  if (token === 'true') return true
  if (token === 'false') return false
  if (token === 'array') return [48.8584]
  if (token === 'object') return { value: 2.2945 }
  if (token.startsWith('string_')) return token.slice(7)
  return Number(token)
}

const path = fileURLToPath(new URL('../fixtures/invalid-gps.csv', import.meta.url))
const [, ...lines] = readFileSync(path, 'utf8').trim().split(/\r?\n/)
const cases = lines.map((line) => {
  const [id, lat, lon, expectedStatus, referenceNotes] = line.split(',')
  return { id, lat: fixtureValue(lat), lon: fixtureValue(lon), expectedStatus, referenceNotes }
})

describe('independent missing and invalid GPS fixtures', () => {
  it('contains at least 20 predefined missing/invalid cases plus boundary controls', () => {
    expect(cases.filter((item) => item.expectedStatus !== 'valid').length).toBeGreaterThanOrEqual(20)
    expect(new Set(cases.map((item) => item.id)).size).toBe(cases.length)
  })

  it.each(cases)('G002/G003/G004 $id', ({ lat, lon, expectedStatus }) => {
    const result = validateGps(lat, lon)
    if (expectedStatus === 'valid') {
      expect(result).toEqual({ lat, lon })
    } else {
      expect(result).toMatchObject({ status: expectedStatus })
    }
  })
})
