import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { decodeBoundaries, decodePlaces } from './binary.mjs'

const publicDir = resolve('public')
const manifestPath = join(publicDir, 'geo/manifest.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
if (manifest.schemaVersion !== 1 || !manifest.rulesVersion || !manifest.datasets) throw new Error('Invalid geo manifest header')

const results = []
for (const [datasetName, dataset] of Object.entries(manifest.datasets)) {
  if (!dataset.datasetVersion || !dataset.files || !dataset.rowCounts) throw new Error(`Incomplete manifest entry: ${datasetName}`)
  const buffers = {}
  for (const [name, file] of Object.entries(dataset.files)) {
    const buffer = await readFile(join(publicDir, file.path))
    const digest = createHash('sha256').update(buffer).digest('hex')
    if (digest !== file.sha256) throw new Error(`${datasetName}/${name}: SHA-256 mismatch`)
    if (buffer.byteLength !== file.rawBytes) throw new Error(`${datasetName}/${name}: raw byte mismatch`)
    if (file.gzipBytes !== undefined && gzipSync(buffer, { level: 9 }).byteLength !== file.gzipBytes) throw new Error(`${datasetName}/${name}: gzip byte mismatch`)
    buffers[name] = buffer
  }
  const countries = JSON.parse(buffers['countries.json'].toString('utf8'))
  if (countries.schemaVersion !== manifest.schemaVersion || !Array.isArray(countries.countries) || !Array.isArray(countries.admin1)) throw new Error(`${datasetName}: invalid countries payload`)
  const countryCodes = new Set(countries.countries.map((country) => country.code))
  if (countryCodes.size !== countries.countries.length) throw new Error(`${datasetName}: duplicate country code`)
  const places = decodePlaces(buffers['places.bin'])
  if (places.length !== dataset.rowCounts.validRows) throw new Error(`${datasetName}: row count mismatch`)
  const ids = new Set()
  const actualCountryCounts = new Uint32Array(countries.countries.length)
  const actualCountryStarts = new Int32Array(countries.countries.length).fill(-1)
  for (const place of places) {
    if (ids.has(place.id)) throw new Error(`${datasetName}: duplicate geonameId ${place.id}`)
    ids.add(place.id)
    if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon) || place.lat < -90 || place.lat > 90 || place.lon < -180 || place.lon > 180) throw new Error(`${datasetName}: invalid coordinate for ${place.id}`)
    if (!place.name.trim() || place.name === 'undefined') throw new Error(`${datasetName}: invalid name for ${place.id}`)
    if (!countries.countries[place.countryIndex]) throw new Error(`${datasetName}: invalid country index for ${place.id}`)
    if (place.admin1Index !== 65535 && !countries.admin1[place.admin1Index]) throw new Error(`${datasetName}: invalid admin1 index for ${place.id}`)
    if (actualCountryCounts[place.countryIndex] === 0) actualCountryStarts[place.countryIndex] = ids.size - 1
    actualCountryCounts[place.countryIndex] += 1
  }
  for (let index = 0; index < countries.countries.length; index += 1) {
    const country = countries.countries[index]
    if (country.count !== actualCountryCounts[index] || (country.count > 0 && country.start !== actualCountryStarts[index])) throw new Error(`${datasetName}: country partition mismatch for ${country.code}`)
  }
  const boundaries = decodeBoundaries(buffers['boundaries.bin'])
  for (const polygon of boundaries.polygons) {
    if (polygon.kind === 0 && !countries.countries[polygon.countryIndex]) throw new Error(`${datasetName}: polygon has invalid country index`)
    if (polygon.kind === 1 && polygon.countryIndex !== -1) throw new Error(`${datasetName}: disputed polygon must not assert a country`)
    for (const ring of polygon.rings) {
      const first = ring[0]
      const last = ring.at(-1)
      if (first[0] !== last[0] || first[1] !== last[1]) throw new Error(`${datasetName}: unclosed polygon ring`)
    }
  }
  const rawBytes = ['places.bin', 'countries.json', 'boundaries.bin'].reduce((sum, name) => sum + buffers[name].byteLength, 0)
  const gzipBytes = ['places.bin', 'countries.json', 'boundaries.bin'].reduce((sum, name) => sum + gzipSync(buffers[name], { level: 9 }).byteLength, 0)
  const withinRawBudget = rawBytes <= 20 * 1024 * 1024
  const withinGzipBudget = gzipBytes <= 5 * 1024 * 1024
  results.push({
    datasetName,
    rows: places.length,
    countries: countryCodes.size,
    polygons: boundaries.polygons.length,
    boundaryLines: boundaries.lines.length,
    rawBytes,
    gzipBytes,
    withinRawBudget,
    withinGzipBudget,
  })
  console.log(JSON.stringify(results.at(-1)))
}
const withinBudget = results.filter((result) => result.withinRawBudget && result.withinGzipBudget)
if (withinBudget.length === 0) throw new Error('No dataset satisfies the static raw 20 MiB / gzip 5 MiB budget')
if (manifest.activeDataset) {
  const active = results.find((result) => result.datasetName === manifest.activeDataset)
  if (!active) throw new Error(`Active dataset ${manifest.activeDataset} is missing from the manifest`)
  if (!active.withinRawBudget || !active.withinGzipBudget) throw new Error(`Active dataset ${manifest.activeDataset} exceeds the static size budget`)
}
console.log(`Geo data integrity verified for ${results.length} dataset(s); ${withinBudget.map((result) => result.datasetName).join(', ')} within budget.`)
