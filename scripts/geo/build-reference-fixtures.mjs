import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import * as shapefile from 'shapefile'
import { GEO_DATA_DATE, SOURCE_FILES } from './sources.mjs'
import { extractZip } from './zip-utils.mjs'

const args = process.argv.slice(2)
function argument(name, fallback) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const sourceDir = resolve(argument('--source-dir', '.geo-cache'))
const outputPath = resolve(argument('--output', 'tests/geo/fixtures/reference-locations.csv'))
const downloads = JSON.parse(await readFile(join(sourceDir, 'downloads.json'), 'utf8'))
const sourceByName = new Map(SOURCE_FILES.map((source) => [source.name, source]))

async function readShapefileBase(baseName, zipName = baseName) {
  const destination = join(sourceDir, 'extracted', baseName)
  if (!existsSync(join(destination, `${baseName}.shp`))) await extractZip(join(sourceDir, `${zipName}.zip`), destination)
  return shapefile.read(join(destination, `${baseName}.shp`), join(destination, `${baseName}.dbf`), { encoding: 'utf-8' })
}

function properties(feature) {
  return Object.fromEntries(Object.entries(feature.properties ?? {}).map(([key, value]) => [key.toLowerCase(), value]))
}
function text(props, key) {
  const value = props[key]
  return value === undefined || value === null ? '' : String(value).trim()
}
function number(value) {
  if (value === '' || value === null || value === undefined) return null
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}
function validPoint(lon, lat) {
  return Number.isFinite(lon) && Number.isFinite(lat) && lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90
}
function unique(values) {
  return [...new Set(values.filter(Boolean))]
}
function wrappedDelta(a, b) {
  let delta = a - b
  if (delta > 180) delta -= 360
  else if (delta < -180) delta += 360
  return delta
}
function haversine(lat1, lon1, lat2, lon2) {
  const radians = Math.PI / 180
  const dLat = (lat2 - lat1) * radians
  const dLon = (lon2 - lon1) * radians
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(dLon / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.sqrt(Math.min(1, a)))
}
function bbox(points) {
  return [Math.min(...points.map((point) => point[0])), Math.min(...points.map((point) => point[1])), Math.max(...points.map((point) => point[0])), Math.max(...points.map((point) => point[1]))]
}
function polygonsOf(geometry) {
  return geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : []
}
function linesOf(geometry) {
  return geometry?.type === 'LineString' ? [geometry.coordinates] : geometry?.type === 'MultiLineString' ? geometry.coordinates : []
}

function ringLocation(ring, lon, lat) {
  const firstLon = ring[0][0]
  const unwrappedLon = firstLon + wrappedDelta(lon, firstLon)
  for (const shift of [0, -360, 360]) {
    const queryLon = unwrappedLon + shift
    let inside = false
    let previousRaw = firstLon
    let previous = [...ring[0]]
    for (let index = 1; index < ring.length; index += 1) {
      const raw = ring[index]
      const current = [previous[0] + wrappedDelta(raw[0], previousRaw), raw[1]]
      const dx = current[0] - previous[0]
      const dy = current[1] - previous[1]
      const px = queryLon - previous[0]
      const py = lat - previous[1]
      const lengthSquared = dx * dx + dy * dy
      const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared))
      if (Math.hypot(px - t * dx, py - t * dy) <= 1e-9) return 2
      if ((previous[1] > lat) !== (current[1] > lat)) {
        const intersection = previous[0] + dx * (lat - previous[1]) / dy
        if (queryLon < intersection) inside = !inside
      }
      previousRaw = raw[0]
      previous = current
    }
    if (inside) return 1
  }
  return 0
}
const polygonBounds = new WeakMap()
function pointInPolygon(polygon, lon, lat) {
  if (!polygonBounds.has(polygon)) polygonBounds.set(polygon, bbox(polygon[0]))
  const [minLon, minLat, maxLon, maxLat] = polygonBounds.get(polygon)
  if (lat < minLat || lat > maxLat || (maxLon - minLon <= 180 && (lon < minLon || lon > maxLon))) return false
  const outer = ringLocation(polygon[0], lon, lat)
  if (outer === 0) return false
  if (outer === 2) return true
  return !polygon.slice(1).some((ring) => ringLocation(ring, lon, lat) === 1)
}

const countryInfo = new Map()
const countryContinent = new Map()
for (const line of (await readFile(join(sourceDir, 'countryInfo.txt'), 'utf8')).split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue
  const fields = line.split('\t')
  countryInfo.set(fields[0], { code: fields[0], iso3: fields[1], name: fields[4] })
  countryContinent.set(fields[0], fields[8])
}
const countryShapes = await readShapefileBase('ne_10m_admin_0_countries')
const disputedShapes = await readShapefileBase('ne_10m_admin_0_disputed_areas')
const boundaryShapes = await readShapefileBase('ne_10m_admin_0_boundary_lines_land')
const populatedShapes = await readShapefileBase('ne_10m_populated_places_simple')

function countryCodeForShape(feature) {
  const props = properties(feature)
  const candidates = [text(props, 'adm0_a3'), text(props, 'iso_a2_eh'), text(props, 'iso_a2')]
  for (const candidate of candidates) {
    if (!candidate || candidate === '-99') continue
    if (countryInfo.has(candidate)) return candidate
    const match = [...countryInfo.values()].find((country) => country.iso3 === candidate)
    if (match) return match.code
  }
  return null
}
const mappedCountries = countryShapes.features.flatMap((feature) => {
  const code = countryCodeForShape(feature)
  return code ? [{ feature, code, polygons: polygonsOf(feature.geometry) }] : []
})
function countryCodesAt(lon, lat) {
  return unique(mappedCountries.filter((country) => country.polygons.some((polygon) => pointInPolygon(polygon, lon, lat))).map((country) => country.code))
}
function featurePoint(feature) {
  const props = properties(feature)
  const propLon = number(props.longitude)
  const propLat = number(props.latitude)
  if (validPoint(propLon, propLat)) return [propLon, propLat]
  const geometry = feature.geometry
  if (geometry?.type === 'Point') return geometry.coordinates
  if (geometry?.type === 'MultiPoint') return geometry.coordinates[0]
  const polygon = polygonsOf(geometry)[0]?.[0]
  if (polygon?.length) {
    const sum = polygon.slice(0, -1).reduce((acc, point) => [acc[0] + point[0], acc[1] + point[1]], [0, 0])
    const count = Math.max(1, polygon.length - 1)
    return [sum[0] / count, sum[1] / count]
  }
  return [NaN, NaN]
}

const populated = []
const allPopulatedPoints = []
for (const feature of populatedShapes.features) {
  const props = properties(feature)
  const [lon, lat] = featurePoint(feature)
  if (!validPoint(lon, lat)) continue
  const name = text(props, 'name')
  const ascii = text(props, 'nameascii') || name
  if (!name && !ascii) continue
  allPopulatedPoints.push({ lon, lat })
  const codes = countryCodesAt(lon, lat)
  if (codes.length !== 1) continue
  const alternate = [text(props, 'namealt'), text(props, 'namepar')].flatMap((value) => value.split(/[|,]/)).map((value) => value.trim())
  populated.push({
    lon, lat, name: name || ascii, names: unique([name, ascii, ...alternate]), countryCode: codes[0],
    population: number(props.pop_max) ?? 0,
    scalerank: number(props.scalerank) ?? 99,
    meganew: number(props.meganew) ?? 0,
    key: `${(name || ascii).toLocaleLowerCase('en')}|${codes[0]}|${lat.toFixed(5)}|${lon.toFixed(5)}`,
    sourceName: 'ne_10m_populated_places_simple.zip',
  })
}
if (populated.length < 100) throw new Error(`Too few independently mapped populated places: ${populated.length}`)

const used = new Set()
const selected = []
function take(record, category, expectedBehavior = 'suggested_city', notes = '') {
  if (!record || used.has(record.key)) return false
  used.add(record.key)
  selected.push({ ...record, category, expectedBehavior, referenceNotes: notes })
  return true
}
function normalizedName(record) {
  return record.name.toLocaleLowerCase('en')
}
function takeNamed(name, category, notes = '') {
  const record = populated.filter((item) => !used.has(item.key) && (normalizedName(item) === name.toLocaleLowerCase('en') || item.names.some((alias) => alias.toLocaleLowerCase('en') === name.toLocaleLowerCase('en'))))
    .sort((a, b) => b.population - a.population || a.countryCode.localeCompare(b.countryCode))[0]
  if (!take(record, category, 'suggested_city', notes || `Named public populated place; Natural Earth reference name ${record?.name ?? name}`)) throw new Error(`Required Natural Earth place not found: ${name}`)
}
function diverseSelect(candidates, count, category, expectedBehavior = 'suggested_city') {
  const groups = new Map()
  for (const record of candidates.filter((item) => !used.has(item.key)).sort((a, b) => b.population - a.population || normalizedName(a).localeCompare(normalizedName(b)) || a.lon - b.lon)) {
    const key = record.countryCode ?? '(unmapped)'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(record)
  }
  let added = 0
  while (added < count) {
    let progressed = false
    for (const key of [...groups.keys()].sort()) {
      const record = groups.get(key).shift()
      if (!record) continue
      if (take(record, category, expectedBehavior, record.referenceNotes ?? `Independent Natural Earth reference; scalerank=${record.scalerank}; population=${record.population}`)) {
        added += 1
        progressed = true
        if (added === count) break
      }
    }
    if (!progressed) break
  }
  if (added !== count) throw new Error(`Only ${added}/${count} diverse records available for ${category}`)
}

// Reserve date-line and coastal references before selecting the general city strata.
const dateline = populated.filter((record) => Math.abs(Math.abs(record.lon) - 180) <= 3)
for (const record of dateline.slice(0, 2)) {
  const inhabited = record.population > 0
  take(record, 'ocean_polar_dateline', inhabited ? 'suggested_city' : 'needs_confirmation',
    `Reference within three degrees of the antimeridian: ${record.name}${inhabited ? '' : ' (zero recorded population, so no city suggestion is asserted)'}`)
}
const coastalNames = ['Lisbon', 'Barcelona', 'Naples', 'Athens', 'Reykjavik', 'Dublin', 'Copenhagen', 'Stockholm', 'Helsinki', 'Cape Town', 'Perth', 'Brisbane', 'Melbourne', 'Auckland', 'Honolulu', 'Hong Kong', 'Singapore', 'Rio de Janeiro', 'Lima', 'Manila']
for (const name of coastalNames) takeNamed(name, 'coast_island', 'Named coastal or island city; coordinates and aliases come from Natural Earth, not GeoNames')

const requiredMajor = ['New York', 'Toronto', 'London', 'Paris', 'Berlin', 'Tokyo', 'Shanghai', 'Sydney', 'Mumbai', 'São Paulo', 'Johannesburg']
for (const name of requiredMajor) takeNamed(name, 'major_city', 'Required country/continent major-city reference with Natural Earth aliases')
const majorCandidates = populated.filter((record) => record.scalerank <= 4 || record.meganew === 1 || record.population >= 500000)
const majorBefore = selected.filter((record) => record.category === 'major_city').length
diverseSelect(majorCandidates, 70 - majorBefore, 'major_city')

// Include the same place name in different countries where the independent source provides one.
const homonym = populated.find((record) => !used.has(record.key) && selected.some((other) => other.countryCode !== record.countryCode && normalizedName(other) === normalizedName(record)))
if (homonym) take(homonym, 'town_suburb', 'suggested_city', `Same-name place in a different country: ${homonym.name}`)
const townBefore = selected.filter((record) => record.category === 'town_suburb').length
const townCandidates = populated.filter((record) => record.scalerank >= 4 && record.population < 500000)
diverseSelect(townCandidates, 45 - townBefore, 'town_suburb')

const landLines = boundaryShapes.features.flatMap((feature) => linesOf(feature.geometry).map((points) => ({ points, bbox: bbox(points) })))
function distanceToLines(lon, lat, maximum = 5) {
  let minimum = Infinity
  const degreesToKm = 6371.0088 * Math.PI / 180
  const scale = degreesToKm * Math.max(1e-6, Math.abs(Math.cos(lat * Math.PI / 180)))
  const padding = maximum / scale
  for (const line of landLines) {
    const [minLon, minLat, maxLon, maxLat] = line.bbox
    if (lat < minLat - 0.1 || lat > maxLat + 0.1 || (maxLon - minLon <= 180 && (lon < minLon - padding || lon > maxLon + padding))) continue
    for (let index = 0; index < line.points.length - 1; index += 1) {
      const a = line.points[index]
      const b = line.points[index + 1]
      const x1 = wrappedDelta(a[0], lon) * scale
      const y1 = (a[1] - lat) * degreesToKm
      const x2 = wrappedDelta(b[0], lon) * scale
      const y2 = (b[1] - lat) * degreesToKm
      const dx = x2 - x1
      const dy = y2 - y1
      const t = dx * dx + dy * dy === 0 ? 0 : Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy)))
      minimum = Math.min(minimum, Math.hypot(x1 + t * dx, y1 + t * dy))
      if (minimum <= 0.01) return minimum
    }
  }
  return minimum
}
const disputedPolygons = disputedShapes.features.flatMap((feature) => polygonsOf(feature.geometry))
const disputedCandidates = populated.filter((record) => !used.has(record.key) && disputedPolygons.some((polygon) => pointInPolygon(polygon, record.lon, record.lat)))
for (const record of disputedCandidates.slice(0, 8)) take(record, 'border_disputed', 'needs_confirmation', 'Populated place lies in a Natural Earth disputed-area polygon; political assignment is intentionally not asserted')
const borderCandidates = populated.filter((record) => !used.has(record.key)).map((record) => ({ ...record, borderDistance: distanceToLines(record.lon, record.lat) })).filter((record) => record.borderDistance <= 4)
for (const record of borderCandidates) record.referenceNotes = `Reference point is ${record.borderDistance.toFixed(3)} km from an unsimplified Natural Earth land boundary; requires conservative review`
const borderBefore = selected.filter((record) => record.category === 'border_disputed').length
diverseSelect(borderCandidates, 20 - borderBefore, 'border_disputed', 'needs_confirmation')

const naturalSources = [
  { sourceName: 'ne_10m_geography_regions_elevation_points.zip', baseName: 'ne_10m_geography_regions_elevation_points' },
  { sourceName: 'ne_10m_geography_regions_points.zip', baseName: 'ne_10m_geography_regions_points' },
  { sourceName: 'ne_10m_parks_and_protected_lands.zip', baseName: 'ne_10m_parks_and_protected_lands_point' },
]
const natural = []
for (const { sourceName, baseName } of naturalSources) {
  const shapes = await readShapefileBase(baseName, sourceName.replace(/\.zip$/, ''))
  for (const feature of shapes.features) {
    const [lon, lat] = featurePoint(feature)
    if (!validPoint(lon, lat)) continue
    const props = properties(feature)
    const name = text(props, 'name') || text(props, 'nameascii') || text(props, 'featurecla') || baseName
    // Every Natural Earth populated place counts here, including features whose country
    // mapping is ambiguous, so a "rural" reference is genuinely far from any settlement.
    const nearest = Math.min(...allPopulatedPoints.map((place) => haversine(lat, lon, place.lat, place.lon)))
    if (nearest < 15) continue
    const codes = countryCodesAt(lon, lat)
    natural.push({
      lon, lat, name, names: [], countryCode: codes[0] ?? null, countryCodes: codes, population: 0, scalerank: 99,
      key: `${sourceName}|${name}|${lat.toFixed(5)}|${lon.toFixed(5)}`, sourceName,
      referenceNotes: `${name}; ${nearest.toFixed(1)} km from the nearest independent Natural Earth populated-place reference; no city is asserted`,
    })
  }
}
diverseSelect(natural, 25, 'rural_nature', 'needs_confirmation')

const oceanPoints = [
  [0, -140], [20, -120], [-30, -100], [30, -40], [-40, 40], [50, 160], [0, 180], [-20, 170], [75, -160], [85, 0],
]
for (const [lat, lon] of oceanPoints) {
  if (countryCodesAt(lon, lat).length !== 0) throw new Error(`Ocean reference unexpectedly intersects a country polygon: ${lat},${lon}`)
  selected.push({ key: `ocean|${lat}|${lon}`, lat, lon, name: 'Open ocean', names: [], countryCode: null, countryCodes: [], category: 'ocean_polar_dateline', expectedBehavior: 'no_match', sourceName: 'ne_10m_admin_0_countries.zip', referenceNotes: 'Point is outside all unsimplified Natural Earth country polygons' })
}
const polarPoints = [[-85, 0], [-85, 45], [-85, -45], [-80, 120], [-80, -120], [-75, 100], [-75, -100], [-78, 20]]
for (const [lat, lon] of polarPoints) {
  const codes = countryCodesAt(lon, lat)
  selected.push({ key: `polar|${lat}|${lon}`, lat, lon, name: 'Polar reference', names: [], countryCode: codes[0] ?? null, countryCodes: codes, category: 'ocean_polar_dateline', expectedBehavior: 'needs_confirmation', sourceName: 'ne_10m_admin_0_countries.zip', referenceNotes: 'High-latitude reference; no nearby city expectation is asserted' })
}

// The PRD mandates confirmation within 5 km of an international land boundary. Points that
// independent Natural Earth lines place inside that buffer must expect confirmation rather
// than an automatic city suggestion, otherwise the coverage denominator would reward a rule
// violation.
for (const record of selected) {
  if (record.expectedBehavior !== 'suggested_city' || record.population === undefined) continue
  const borderDistance = distanceToLines(record.lon, record.lat)
  if (Number.isFinite(borderDistance) && borderDistance <= 5) {
    record.expectedBehavior = 'needs_confirmation'
    record.referenceNotes = `${record.referenceNotes}; ${borderDistance.toFixed(3)} km from an unsimplified Natural Earth land boundary, inside the 5 km conservative confirmation buffer`
  }
}

const categoryCounts = { major_city: 70, town_suburb: 45, rural_nature: 25, border_disputed: 20, coast_island: 20, ocean_polar_dateline: 20 }
for (const [category, expected] of Object.entries(categoryCounts)) {
  const actual = selected.filter((record) => record.category === category).length
  if (actual !== expected) throw new Error(`${category}: expected ${expected}, got ${actual}`)
}
if (selected.length !== 200 || new Set(selected.map((record) => record.key)).size !== 200) throw new Error('Reference fixture count or uniqueness check failed')
const countriesCovered = new Set(selected.flatMap((record) => record.countryCodes ?? (record.countryCode ? [record.countryCode] : [])))
for (const code of ['US', 'CA', 'GB', 'FR', 'DE', 'JP', 'CN', 'AU', 'IN', 'BR', 'ZA']) if (!countriesCovered.has(code)) throw new Error(`Required country missing: ${code}`)
if (countriesCovered.size < 25) throw new Error(`Only ${countriesCovered.size} countries covered`)
const continents = new Set([...countriesCovered].map((code) => countryContinent.get(code)).filter(Boolean))
if (continents.size < 6) throw new Error(`Only ${continents.size} continents covered`)
if (!dateline.length) throw new Error('No antimeridian reference available')
const nameCounts = new Map()
for (const record of selected.filter((item) => item.names.length)) {
  const key = normalizedName(record)
  if (!nameCounts.has(key)) nameCounts.set(key, new Set())
  nameCounts.get(key).add(record.countryCode)
}
if (![...nameCounts.values()].some((codes) => codes.size > 1)) throw new Error('No same-name places in different countries')

// Documented local-script names for a few selected cities. These are curated from the cited
// public encyclopedia articles, never from GeoNames, and only widen acceptable aliases.
const localScriptNames = [
  { city: 'Tokyo', name: '東京', language: 'ja', url: 'https://en.wikipedia.org/wiki/Tokyo' },
  { city: 'Shanghai', name: '上海', language: 'zh', url: 'https://en.wikipedia.org/wiki/Shanghai' },
  { city: 'Athens', name: 'Αθήνα', language: 'el', url: 'https://en.wikipedia.org/wiki/Athens' },
  { city: 'Cairo', name: 'القاهرة', language: 'ar', url: 'https://en.wikipedia.org/wiki/Cairo' },
  { city: 'Moscow', name: 'Москва', language: 'ru', url: 'https://en.wikipedia.org/wiki/Moscow' },
]
const appliedLocalScriptNames = []
for (const entry of localScriptNames) {
  const record = selected.find((item) => normalizedName(item) === entry.city.toLocaleLowerCase('en'))
  if (!record) continue
  record.names = unique([...record.names, entry.name])
  record.referenceNotes = `${record.referenceNotes}; local-script name from ${entry.url}`
  appliedLocalScriptNames.push(entry)
}
if (!selected.some((record) => record.names.some((name) => /[^\u0000-\u024f\u1e00-\u1eff]/u.test(name)))) throw new Error('No non-Latin reference alias found')

function hashText(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}
const rows = []
for (const [category, count] of Object.entries(categoryCounts)) {
  const records = selected.filter((record) => record.category === category)
  records.sort((a, b) => normalizedName(a).localeCompare(normalizedName(b)) || a.lat - b.lat || a.lon - b.lon)
  records.forEach((record, index) => { record.id = `${category}_${String(index + 1).padStart(3, '0')}` })
  records.sort((a, b) => hashText(a.id) - hashText(b.id))
  const tuningCount = Math.floor(count * 0.6)
  records.forEach((record, index) => {
    const source = sourceByName.get(record.sourceName)
    const snapshot = downloads.files[record.sourceName]
    rows.push({
      id: record.id,
      category,
      lat: record.lat.toFixed(6),
      lon: record.lon.toFixed(6),
      expectedCountryCodes: (record.countryCodes ?? (record.countryCode ? [record.countryCode] : [])).join('|'),
      acceptableCityNames: record.names.join('|'),
      expectedBehavior: record.expectedBehavior,
      sourceUrl: source.url,
      sourceDate: snapshot?.lastModified && Number.isFinite(Date.parse(snapshot.lastModified))
        ? new Date(snapshot.lastModified).toISOString().slice(0, 10)
        : snapshot?.downloadedAtUtc?.slice(0, 10) ?? GEO_DATA_DATE,
      referenceNotes: record.referenceNotes,
      split: index < tuningCount ? 'tune' : 'holdout',
    })
  })
}
const holdoutCount = rows.filter((row) => row.split === 'holdout').length
if (holdoutCount < 80) throw new Error(`Holdout has only ${holdoutCount} rows`)
const headers = ['id', 'category', 'lat', 'lon', 'expectedCountryCodes', 'acceptableCityNames', 'expectedBehavior', 'sourceUrl', 'sourceDate', 'referenceNotes', 'split']
function csv(value) {
  const string = String(value ?? '')
  return /[",\r\n]/.test(string) ? `"${string.replaceAll('"', '""')}"` : string
}
const content = `${headers.join(',')}\n${rows.map((row) => headers.map((header) => csv(row[header])).join(',')).join('\n')}\n`
await mkdir(resolve(outputPath, '..'), { recursive: true })
await writeFile(outputPath, content)
const manifest = {
  schemaVersion: 1,
  frozenBeforeDatasetComparison: true,
  generatedAtUtc: new Date().toISOString(),
  sourceBasis: 'Natural Earth public reference features only; no GeoNames city centre or resolver output is used for expectations',
  rows: rows.length,
  holdoutRows: holdoutCount,
  categoryCounts,
  countries: countriesCovered.size,
  continents: [...continents].sort(),
  sha256: createHash('sha256').update(content).digest('hex'),
  localScriptNames: appliedLocalScriptNames,
  sourceSnapshots: Object.fromEntries([...new Set(rows.map((row) => row.sourceUrl))].map((url) => {
    const source = SOURCE_FILES.find((item) => item.url === url)
    return [source.name, downloads.files[source.name]]
  })),
}
await writeFile(outputPath.replace(/\.csv$/, '.manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(JSON.stringify(manifest, null, 2))
