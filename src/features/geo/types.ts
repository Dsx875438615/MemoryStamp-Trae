export type GeoStatus = 'idle' | 'loading' | 'suggested' | 'needs_confirmation'
  | 'no_match' | 'missing_gps' | 'invalid_gps' | 'unavailable'

export type GeoAvailability = 'off' | 'loading' | 'ready' | 'unavailable'

export type GeoBatchState = {
  status: 'idle' | 'loading' | 'running' | 'done' | 'error'
  total: number
  done: number
  suggested: number
  needsConfirmation: number
  noMatch: number
  failed: number
}

export type PlaceCandidate = {
  geonameId?: number
  city?: string
  region?: string
  countryCode: string
  countryName: string
  distanceKm?: number
  regionSource?: 'candidate_admin1' | 'verified_boundary'
}

export type GeoResult = {
  status: GeoStatus
  candidate?: PlaceCandidate
  alternatives?: PlaceCandidate[]
  reasonCode?: string
  datasetVersion?: string
  rulesVersion?: string
}

export type PhotoLocation = {
  result?: GeoResult
  manualLabel?: string
  choice: 'unset' | 'accepted' | 'manual' | 'hidden'
  acceptedCandidate?: PlaceCandidate
  requestId?: number
}

export type LocationFormat = 'city_country' | 'city_only' | 'country_only' | 'custom'

export type GeoRules = {
  maxCityDistanceKm: number
  borderBufferKm: number
  competingCountryGapKm: number
  candidateLimit: number
  // A settlement's plausible urban radius grows with population: the floor applies to hamlets
  // and the maximum distance is only reached by cities at or above the reference population.
  urbanRadiusFloorKm: number
  urbanRadiusReferencePopulation: number
}

export type CountryRecord = {
  code: string
  iso3: string
  name: string
  start: number
  count: number
}

export type Admin1Record = { key: string; name: string | null }

export type CountryPayload = {
  schemaVersion: number
  countries: CountryRecord[]
  admin1: Admin1Record[]
}

export type PlaceRecord = {
  id: number
  lat: number
  lon: number
  population: number
  name: string
  countryIndex: number
  admin1Index: number
}

export type Bbox = [number, number, number, number]

export type BoundaryPolygon = {
  countryIndex: number
  ringOffset: number
  ringCount: number
  bbox: Bbox
  kind: 0 | 1
}

export type BoundaryLine = {
  pointOffset: number
  pointCount: number
  bbox: Bbox
}

export type BoundaryData = {
  polygons: BoundaryPolygon[]
  rings: Uint32Array
  lines: BoundaryLine[]
  points: Int32Array
}

export type GeoDataset = {
  version: string
  rulesVersion: string
  places: PlaceRecord[]
  countries: CountryRecord[]
  admin1: Admin1Record[]
  boundaries: BoundaryData
}
