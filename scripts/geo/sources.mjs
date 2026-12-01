export const GEO_DATA_DATE = '2026-11-30'
export const GEO_SCHEMA_VERSION = 1
export const GEO_RULES_VERSION = '2026-11-30.v1'

const geonamesBase = 'https://download.geonames.org/export/dump'
const naturalEarthBase = 'https://naturalearth.s3.amazonaws.com/10m_cultural'
const naturalEarthPhysicalBase = 'https://naturalearth.s3.amazonaws.com/10m_physical'

export const SOURCE_FILES = [
  { name: 'cities5000.zip', url: `${geonamesBase}/cities5000.zip`, role: 'GeoNames complete cities5000 snapshot' },
  { name: 'cities1000.zip', url: `${geonamesBase}/cities1000.zip`, role: 'GeoNames complete cities1000 snapshot' },
  { name: 'countryInfo.txt', url: `${geonamesBase}/countryInfo.txt`, role: 'GeoNames ISO country names and mappings' },
  { name: 'admin1CodesASCII.txt', url: `${geonamesBase}/admin1CodesASCII.txt`, role: 'GeoNames first-order administrative division names' },
  { name: 'alternateNamesV2.zip', url: `${geonamesBase}/alternateNamesV2.zip`, role: 'GeoNames language-tagged alternate names' },
  { name: 'featureCodes_en.txt', url: `${geonamesBase}/featureCodes_en.txt`, role: 'GeoNames official feature code definitions' },
  { name: 'geonames-readme.txt', url: `${geonamesBase}/readme.txt`, role: 'GeoNames format and CC BY 4.0 notice' },
  { name: 'ne_10m_admin_0_countries.zip', url: `${naturalEarthBase}/ne_10m_admin_0_countries.zip`, role: 'Natural Earth 1:10m country polygons' },
  { name: 'ne_10m_admin_0_boundary_lines_land.zip', url: `${naturalEarthBase}/ne_10m_admin_0_boundary_lines_land.zip`, role: 'Natural Earth 1:10m land boundary lines' },
  { name: 'ne_10m_admin_0_disputed_areas.zip', url: `${naturalEarthBase}/ne_10m_admin_0_disputed_areas.zip`, role: 'Natural Earth 1:10m disputed area polygons' },
  { name: 'ne_10m_populated_places_simple.zip', url: `${naturalEarthBase}/ne_10m_populated_places_simple.zip`, role: 'Natural Earth independent public reference locations' },
  { name: 'ne_10m_geography_regions_elevation_points.zip', url: `${naturalEarthPhysicalBase}/ne_10m_geography_regions_elevation_points.zip`, role: 'Natural Earth independent mountain and natural reference locations' },
  { name: 'ne_10m_geography_regions_points.zip', url: `${naturalEarthPhysicalBase}/ne_10m_geography_regions_points.zip`, role: 'Natural Earth independent geographic region reference locations' },
  { name: 'ne_10m_parks_and_protected_lands.zip', url: `${naturalEarthBase}/ne_10m_parks_and_protected_lands.zip`, role: 'Natural Earth independent park reference locations' },
]

export const DATASET_NAMES = ['cities5000', 'cities1000']

export const PLACE_FEATURE_CODES = new Set([
  'PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLA5',
  'PPLC', 'PPLCD', 'PPLF', 'PPLG', 'PPLL', 'PPLR', 'PPLS',
])

export const REJECTED_HISTORIC_CODES = new Set(['PPLCH', 'PPLH', 'PPLQ', 'PPLW', 'PPLX', 'STLMT'])
