import { createHash } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import * as shapefile from 'shapefile'
import { DATASET_NAMES, GEO_DATA_DATE, GEO_RULES_VERSION, GEO_SCHEMA_VERSION, PLACE_FEATURE_CODES, SOURCE_FILES } from './sources.mjs'
import { extractZip, zipLines } from './zip-utils.mjs'
import { encodeBoundaries, encodePlaces } from './binary.mjs'
import { geometryLines, geometryPolygons } from './geometry.mjs'
import { choosePreferredEnglishAlias, selectDisplayName } from './names.mjs'

const args = process.argv.slice(2)
function argument(name, fallback) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const requestedDataset = argument('--dataset', 'all')
if (requestedDataset !== 'all' && !DATASET_NAMES.includes(requestedDataset)) throw new Error(`Unknown dataset: ${requestedDataset}`)
const datasetNames = requestedDataset === 'all' ? DATASET_NAMES : [requestedDataset]
const sourceDir = resolve(argument('--source-dir', '.geo-cache'))
const outputDir = resolve(argument('--output-dir', 'public/geo'))
const simplificationTolerance = Number(argument('--tolerance', '0.0015'))
if (!Number.isFinite(simplificationTolerance) || simplificationTolerance < 0 || simplificationTolerance > 0.01) throw new Error('Invalid simplification tolerance')
const downloadsPath = join(sourceDir, 'downloads.json')
if (!existsSync(downloadsPath)) throw new Error(`Missing ${downloadsPath}; run node scripts/geo/download-data.mjs first`)
const downloads = JSON.parse(await readFile(downloadsPath, 'utf8'))

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

for (const source of SOURCE_FILES) {
  const path = join(sourceDir, source.name)
  const snapshot = downloads.files[source.name]
  if (!snapshot || !existsSync(path)) throw new Error(`Missing source snapshot: ${source.name}`)
  const actualHash = await sha256(path)
  if (actualHash !== snapshot.sha256) throw new Error(`Source hash mismatch: ${source.name}`)
}

async function textLines(path) {
  const text = await readFile(path, 'utf8')
  return text.split(/\r?\n/)
}

function strictNumber(value) {
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const countries = []
const countryByCode = new Map()
const countryByIso3 = new Map()
for (const line of await textLines(join(sourceDir, 'countryInfo.txt'))) {
  if (!line || line.startsWith('#')) continue
  const fields = line.split('\t')
  if (fields.length < 6 || !fields[0] || !fields[1] || !fields[4]) throw new Error('Invalid countryInfo.txt row')
  const country = { code: fields[0], iso3: fields[1], name: fields[4], start: 0, count: 0 }
  countries.push(country)
  countryByCode.set(country.code, country)
  countryByIso3.set(country.iso3, country)
}
countries.sort((a, b) => a.code.localeCompare(b.code))

const admin1ByKey = new Map()
for (const line of await textLines(join(sourceDir, 'admin1CodesASCII.txt'))) {
  if (!line) continue
  const fields = line.split('\t')
  if (fields.length < 2 || !fields[0] || !fields[1]) throw new Error('Invalid admin1CodesASCII.txt row')
  admin1ByKey.set(fields[0], { key: fields[0], name: fields[1] })
}

const featureDefinitions = new Map()
for (const line of await textLines(join(sourceDir, 'featureCodes_en.txt'))) {
  if (!line) continue
  const fields = line.split('\t')
  if (fields.length < 2) throw new Error('Invalid featureCodes_en.txt row')
  featureDefinitions.set(fields[0], fields[1])
}
for (const code of PLACE_FEATURE_CODES) {
  if (!featureDefinitions.has(`P.${code}`)) throw new Error(`Allowlisted feature code lacks an official definition: ${code}`)
}

async function readCities(datasetName) {
  const byId = new Map()
  const rejectedFeatureCodes = {}
  const rejectionReasons = {}
  let sourceRows = 0
  const reject = (reason) => { rejectionReasons[reason] = (rejectionReasons[reason] ?? 0) + 1 }
  for await (const line of zipLines(join(sourceDir, `${datasetName}.zip`))) {
    if (!line) continue
    sourceRows += 1
    const fields = line.split('\t')
    if (fields.length !== 19) throw new Error(`Invalid ${datasetName} TSV row ${sourceRows}: expected 19 columns, got ${fields.length}`)
    if (fields[6] !== 'P' || !PLACE_FEATURE_CODES.has(fields[7])) {
      rejectedFeatureCodes[fields[7] || '(empty)'] = (rejectedFeatureCodes[fields[7] || '(empty)'] ?? 0) + 1
      reject('feature_code')
      continue
    }
    const idText = fields[0]
    if (!/^[1-9]\d*$/.test(idText) || Number(idText) > 4294967295) {
      reject('invalid_id')
      continue
    }
    const id = Number(idText)
    if (byId.has(id)) throw new Error(`Duplicate geonameId ${id} in ${datasetName}`)
    const lat = strictNumber(fields[4])
    const lon = strictNumber(fields[5])
    if (lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      reject('invalid_coordinate')
      continue
    }
    const country = countryByCode.get(fields[8])
    if (!country) {
      reject('unknown_country')
      continue
    }
    const mainName = fields[1].trim()
    const asciiName = fields[2].trim()
    if (!mainName && !asciiName) {
      reject('missing_name')
      continue
    }
    const population = fields[14] === '' ? 0 : strictNumber(fields[14])
    if (population === null || population < 0 || population > 4294967295 || !Number.isInteger(population)) {
      reject('invalid_population')
      continue
    }
    const admin1Code = fields[10]
    const admin1Key = admin1Code ? `${fields[8]}.${admin1Code}` : null
    byId.set(id, {
      id, lat, lon, population,
      mainName: mainName || asciiName,
      asciiName: asciiName || mainName,
      countryCode: fields[8], admin1Key,
      featureCode: fields[7],
    })
  }
  return { datasetName, byId, stats: { sourceRows, acceptedBeforeAliases: byId.size, rejectedFeatureCodes, rejectionReasons } }
}

const datasets = []
for (const name of datasetNames) {
  console.log(`Parsing complete ${name} snapshot`)
  const dataset = await readCities(name)
  datasets.push(dataset)
  console.log(`${name}: ${dataset.byId.size} accepted modern P-class records`)
}

const neededIds = new Set()
for (const dataset of datasets) for (const id of dataset.byId.keys()) neededIds.add(String(id))
const englishAliases = new Map()
let aliasRows = 0
let relevantEnglishRows = 0
console.log('Streaming complete alternateNamesV2 snapshot; only preferred non-historical English names are retained')
for await (const line of zipLines(join(sourceDir, 'alternateNamesV2.zip'), (entry) => entry === 'alternateNamesV2.txt')) {
  if (!line) continue
  aliasRows += 1
  const firstTab = line.indexOf('\t')
  const secondTab = line.indexOf('\t', firstTab + 1)
  const thirdTab = line.indexOf('\t', secondTab + 1)
  const fourthTab = line.indexOf('\t', thirdTab + 1)
  if (firstTab < 1 || secondTab < 0 || thirdTab < 0 || fourthTab < 0) throw new Error(`Invalid alternateNamesV2 row ${aliasRows}`)
  const geonameId = line.slice(firstTab + 1, secondTab)
  if (line.slice(secondTab + 1, thirdTab) !== 'en' || !neededIds.has(geonameId)) continue
  const fields = line.split('\t')
  if (fields.length < 10) throw new Error(`Invalid alternateNamesV2 row ${aliasRows}: expected at least 10 columns`)
  if (fields[4] !== '1' || fields[7] === '1') continue
  const name = fields[3].trim()
  if (!name) continue
  relevantEnglishRows += 1
  const alternateId = Number(fields[0])
  if (!Number.isSafeInteger(alternateId)) throw new Error(`Invalid alternateNameId at row ${aliasRows}`)
  const selected = choosePreferredEnglishAlias(englishAliases.get(geonameId), name, alternateId)
  if (selected) englishAliases.set(geonameId, selected)
}

for (const dataset of datasets) {
  const nameSources = { preferred_english: 0, geonames_main: 0, ascii_fallback: 0 }
  for (const place of dataset.byId.values()) {
    const alias = englishAliases.get(String(place.id))
    const display = selectDisplayName(place.mainName, place.asciiName, alias?.name)
    place.name = display.name
    place.nameSource = display.nameSource
    nameSources[display.nameSource] += 1
    delete place.mainName
    delete place.asciiName
  }
  dataset.stats.aliasRows = aliasRows
  dataset.stats.relevantPreferredEnglishRows = relevantEnglishRows
  dataset.stats.nameSources = nameSources
}

async function readShapefileBase(baseName) {
  const destination = join(sourceDir, 'extracted', baseName)
  if (!existsSync(join(destination, `${baseName}.shp`))) await extractZip(join(sourceDir, `${baseName}.zip`), destination)
  return shapefile.read(join(destination, `${baseName}.shp`), join(destination, `${baseName}.dbf`), { encoding: 'utf-8' })
}

console.log('Preparing Natural Earth conservative boundaries')
function cleanText(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\u0000+/g, '').trim()
}
const countryShapes = await readShapefileBase('ne_10m_admin_0_countries')
const disputedShapes = await readShapefileBase('ne_10m_admin_0_disputed_areas')
const boundaryShapes = await readShapefileBase('ne_10m_admin_0_boundary_lines_land')
const polygons = []
const unmappedCountryShapes = []
for (const feature of countryShapes.features) {
  if (!feature.geometry) continue
  const properties = feature.properties
  const iso3 = cleanText(properties.ADM0_A3)
  const iso2 = cleanText(properties.ISO_A2_EH) || cleanText(properties.ISO_A2)
  const country = countryByIso3.get(iso3) ?? countryByCode.get(iso2)
  if (!country) unmappedCountryShapes.push({ name: cleanText(properties.NAME) || cleanText(properties.ADMIN) || '(unknown)', ADM0_A3: iso3, ISO_A2: iso2 })
  const countryIndex = country ? countries.indexOf(country) : -1
  polygons.push(...geometryPolygons(feature.geometry, countryIndex, country ? 0 : 1, simplificationTolerance))
}
for (const feature of disputedShapes.features) {
  if (feature.geometry) polygons.push(...geometryPolygons(feature.geometry, -1, 1, simplificationTolerance))
}
const lines = []
for (const feature of boundaryShapes.features) {
  if (feature.geometry) lines.push(...geometryLines(feature.geometry, simplificationTolerance))
}
const boundaryBuffer = encodeBoundaries(polygons, lines)
const boundaryGzipBytes = gzipSync(boundaryBuffer, { level: 9 }).byteLength
console.log(`Boundaries: ${polygons.length} polygons, ${lines.length} land lines, ${boundaryBuffer.byteLength} raw bytes, ${boundaryGzipBytes} gzip bytes`)

const notice = `MemoryStamp offline place data\n\nGeoNames\nhttps://www.geonames.org/\nhttps://download.geonames.org/export/dump/\nLicensed under Creative Commons Attribution 4.0 (CC BY 4.0).\nhttps://creativecommons.org/licenses/by/4.0/\nGeoNames data is provided as-is without warranty of accuracy, timeliness or completeness.\nThis distribution filters modern populated-place feature codes, joins fixed country/admin1 mappings, and selects preferred non-historical English aliases where available. It does not imply endorsement by GeoNames.\n\nNatural Earth\nhttps://www.naturalearthdata.com/\nNatural Earth vector data is in the public domain.\nhttps://www.naturalearthdata.com/about/terms-of-use/\nCountry polygons, disputed areas and land boundary lines are simplified conservative cartographic references, not legal boundary evidence.\nBoundary policy: https://www.naturalearthdata.com/about/disputed-boundaries-policy/\nMade with Natural Earth. No endorsement is implied.\n\nSource snapshots and transformations\nSnapshot label: ${GEO_DATA_DATE}\nRing/line simplification tolerance: ${simplificationTolerance} degrees\nExact upstream SHA-256 values are recorded in manifest.json and docs/GPS_DATA_SOURCES.md.\n\nRuntime dependencies\nKDBush and geokdbush: ISC License, copyright Vladimir Agafonkin.\nhttps://github.com/mourner/kdbush\nhttps://github.com/mourner/geokdbush\n`

const manifestPath = join(outputDir, 'manifest.json')
const manifest = existsSync(manifestPath)
  ? JSON.parse(await readFile(manifestPath, 'utf8'))
  : { schemaVersion: GEO_SCHEMA_VERSION, rulesVersion: GEO_RULES_VERSION, activeDataset: null, datasets: {} }
manifest.schemaVersion = GEO_SCHEMA_VERSION
manifest.rulesVersion = GEO_RULES_VERSION
manifest.generatedAtUtc = new Date().toISOString()
manifest.simplificationToleranceDegrees = simplificationTolerance

for (const dataset of datasets) {
  const countryOrder = new Map(countries.map((country, index) => [country.code, index]))
  const places = [...dataset.byId.values()].sort((a, b) => countryOrder.get(a.countryCode) - countryOrder.get(b.countryCode) || a.id - b.id)
  for (const country of countries) { country.start = 0; country.count = 0 }
  for (let index = 0; index < places.length; index += 1) {
    const country = countryByCode.get(places[index].countryCode)
    if (country.count === 0) country.start = index
    country.count += 1
  }
  const usedAdmin1 = [...new Set(places.map((place) => place.admin1Key).filter(Boolean))].sort().map((key) => admin1ByKey.get(key) ?? { key, name: null })
  const admin1Indexes = new Map(usedAdmin1.map((region, index) => [region.key, index]))
  const countriesPayload = {
    schemaVersion: GEO_SCHEMA_VERSION,
    countries: countries.map((country) => ({ code: country.code, iso3: country.iso3, name: country.name, start: country.start, count: country.count })),
    admin1: usedAdmin1,
  }
  const placesBuffer = encodePlaces(places, countries, usedAdmin1)
  const countriesBuffer = Buffer.from(JSON.stringify(countriesPayload))
  const version = `${GEO_DATA_DATE}-${dataset.datasetName}-v1`
  const directory = join(outputDir, version)
  await mkdir(directory, { recursive: true })
  const files = {
    'places.bin': placesBuffer,
    'countries.json': countriesBuffer,
    'boundaries.bin': boundaryBuffer,
    'NOTICE.txt': Buffer.from(notice),
  }
  const fileManifest = {}
  for (const [name, buffer] of Object.entries(files)) {
    await writeFile(join(directory, name), buffer)
    fileManifest[name] = {
      path: `geo/${version}/${name}`,
      rawBytes: buffer.byteLength,
      gzipBytes: name === 'NOTICE.txt' ? undefined : gzipSync(buffer, { level: 9 }).byteLength,
      sha256: createHash('sha256').update(buffer).digest('hex'),
    }
  }
  const report = {
    dataset: dataset.datasetName,
    version,
    ...dataset.stats,
    validRows: places.length,
    usedAdmin1Mappings: usedAdmin1.length,
    missingAdmin1Mappings: usedAdmin1.filter((region) => region.name === null).length,
    boundaryPolygons: polygons.length,
    boundaryLines: lines.length,
    unmappedCountryShapes,
    simplificationToleranceDegrees: simplificationTolerance,
  }
  await writeFile(join(directory, 'data-report.json'), `${JSON.stringify(report, null, 2)}\n`)
  manifest.datasets[dataset.datasetName] = {
    datasetVersion: version,
    rowCounts: { sourceRows: dataset.stats.sourceRows, validRows: places.length, rejectedRows: dataset.stats.sourceRows - places.length },
    sourceSnapshots: Object.fromEntries(SOURCE_FILES.filter((source) => !source.role.includes('reference')).map((source) => [source.name, downloads.files[source.name]])),
    files: fileManifest,
    dataReport: `geo/${version}/data-report.json`,
  }
  console.log(`${dataset.datasetName}: ${places.length} rows, places raw=${placesBuffer.byteLength}, gzip=${fileManifest['places.bin'].gzipBytes}`)
}
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Wrote ${manifestPath}`)
