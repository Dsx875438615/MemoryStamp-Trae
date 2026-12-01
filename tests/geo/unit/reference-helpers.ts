import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export type ReferenceLocation = {
  id: string
  category: 'major_city' | 'town_suburb' | 'rural_nature' | 'border_disputed' | 'coast_island' | 'ocean_polar_dateline'
  lat: number
  lon: number
  expectedCountryCodes: string[]
  acceptableCityNames: string[]
  expectedBehavior: 'suggested_city' | 'needs_confirmation' | 'no_match'
  sourceUrl: string
  sourceDate: string
  referenceNotes: string
  split: 'tune' | 'holdout'
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') quoted = false
      else field += character
    } else if (character === '"') quoted = true
    else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n') {
      row.push(field.endsWith('\r') ? field.slice(0, -1) : field)
      if (row.some((value) => value !== '')) rows.push(row)
      row = []
      field = ''
    } else field += character
  }
  if (field || row.length) {
    row.push(field.endsWith('\r') ? field.slice(0, -1) : field)
    rows.push(row)
  }
  if (quoted) throw new Error('Unclosed CSV quote')
  return rows
}

export const REFERENCE_FIXTURE_PATH = fileURLToPath(new URL('../fixtures/reference-locations.csv', import.meta.url))

export async function loadReferenceLocations(): Promise<ReferenceLocation[]> {
  const [headers, ...rows] = parseCsv(await readFile(REFERENCE_FIXTURE_PATH, 'utf8'))
  const expected = ['id', 'category', 'lat', 'lon', 'expectedCountryCodes', 'acceptableCityNames', 'expectedBehavior', 'sourceUrl', 'sourceDate', 'referenceNotes', 'split']
  if (JSON.stringify(headers) !== JSON.stringify(expected)) throw new Error('Unexpected reference fixture schema')
  return rows.map((values) => {
    if (values.length !== headers.length) throw new Error(`Invalid reference row width: ${values[0]}`)
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index]]))
    return {
      ...row,
      lat: Number(row.lat),
      lon: Number(row.lon),
      expectedCountryCodes: row.expectedCountryCodes.split('|').filter(Boolean),
      acceptableCityNames: row.acceptableCityNames.split('|').filter(Boolean),
    } as ReferenceLocation
  })
}
