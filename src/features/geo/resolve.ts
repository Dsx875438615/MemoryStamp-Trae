import KDBush from 'kdbush'
import { around } from 'geokdbush'
import { distanceToLandBoundaryKm, locateCountry } from './boundaries'
import { haversineDistanceKm } from './distance'
import { DEFAULT_GEO_RULES, validateGps, withinDistanceKm } from './rules'
import type { GeoDataset, GeoResult, GeoRules, PlaceCandidate, PlaceRecord } from './types'

type ScoredPlace = { place: PlaceRecord; distanceKm: number }
type PlaceIndex = { index: KDBush; toGlobal: (id: number) => number }

function compareScored(a: ScoredPlace, b: ScoredPlace): number {
  return a.distanceKm - b.distanceKm || b.place.population - a.place.population || a.place.id - b.place.id
}

// Neighbourhoods and districts often sit closer to a photo than the city they belong to.
// Rank candidates by prominence so the labelled city wins over an adjacent suburb while a
// small town within a few kilometres still beats a distant metropolis.
function compareProminence(a: ScoredPlace, b: ScoredPlace): number {
  const scoreA = a.place.population / (a.distanceKm + 1)
  const scoreB = b.place.population / (b.distanceKm + 1)
  return scoreB - scoreA || compareScored(a, b)
}

export class GeoResolver {
  private readonly globalIndex: PlaceIndex
  private readonly countryIndexes = new Map<number, PlaceIndex>()
  private readonly cache = new Map<string, GeoResult>()
  readonly rules: GeoRules

  constructor(readonly dataset: GeoDataset, rules: GeoRules = DEFAULT_GEO_RULES) {
    this.rules = { ...rules }
    this.globalIndex = this.makeIndex(dataset.places.map((_, index) => index))
    for (let countryIndex = 0; countryIndex < dataset.countries.length; countryIndex += 1) {
      const country = dataset.countries[countryIndex]
      if (country.count === 0) continue
      const indexes = Array.from({ length: country.count }, (_, offset) => country.start + offset)
      this.countryIndexes.set(countryIndex, this.makeIndex(indexes))
    }
  }

  private makeIndex(globalIndexes: number[]): PlaceIndex {
    const index = new KDBush(globalIndexes.length)
    for (const globalIndex of globalIndexes) {
      const place = this.dataset.places[globalIndex]
      index.add(place.lon, place.lat)
    }
    index.finish()
    return { index, toGlobal: (id) => globalIndexes[id] }
  }

  private indexedNearest(index: PlaceIndex, lat: number, lon: number, limit: number, predicate?: (globalIndex: number) => boolean, maxDistance?: number): ScoredPlace[] {
    const filter = predicate ? (id: number) => predicate(index.toGlobal(id)) : undefined
    const ids = around(index.index, lon, lat, limit, maxDistance, filter)
    let scored = ids.map((id) => {
      const place = this.dataset.places[index.toGlobal(id)]
      return { place, distanceKm: haversineDistanceKm(lat, lon, place.lat, place.lon) }
    }).sort(compareScored)
    if (ids.length === limit && scored.length > 0) {
      const tieDistance = scored.at(-1)!.distanceKm + 0.00001
      const tiedIds = around(index.index, lon, lat, Infinity, tieDistance, filter)
      scored = tiedIds.map((id) => {
        const place = this.dataset.places[index.toGlobal(id)]
        return { place, distanceKm: haversineDistanceKm(lat, lon, place.lat, place.lon) }
      }).sort(compareScored)
    }
    return scored.slice(0, limit)
  }

  nearestForCountry(countryIndex: number, lat: number, lon: number, naive = false): ScoredPlace[] {
    if (!naive) {
      const index = this.countryIndexes.get(countryIndex)
      return index ? this.indexedNearest(index, lat, lon, this.rules.candidateLimit) : []
    }
    const country = this.dataset.countries[countryIndex]
    if (!country) return []
    const scored: ScoredPlace[] = []
    for (let index = country.start; index < country.start + country.count; index += 1) {
      const place = this.dataset.places[index]
      scored.push({ place, distanceKm: haversineDistanceKm(lat, lon, place.lat, place.lon) })
    }
    return scored.sort(compareScored).slice(0, this.rules.candidateLimit)
  }

  prominenceForCountry(countryIndex: number, lat: number, lon: number): ScoredPlace[] {
    const index = this.countryIndexes.get(countryIndex)
    if (!index) return []
    const ids = around(index.index, lon, lat, Infinity, this.rules.maxCityDistanceKm + 1e-9)
    return ids.map((id) => {
      const place = this.dataset.places[index.toGlobal(id)]
      return { place, distanceKm: haversineDistanceKm(lat, lon, place.lat, place.lon) }
    }).sort(compareProminence)
  }

  private urbanRadiusKm(population: number): number {
    const { urbanRadiusFloorKm, urbanRadiusReferencePopulation, maxCityDistanceKm } = this.rules
    const share = urbanRadiusReferencePopulation > 0 ? Math.min(1, Math.max(0, population) / urbanRadiusReferencePopulation) : 1
    return Math.min(maxCityDistanceKm, urbanRadiusFloorKm + (maxCityDistanceKm - urbanRadiusFloorKm) * share)
  }

  private candidate(scored: ScoredPlace): PlaceCandidate {
    const { place, distanceKm } = scored
    const country = this.dataset.countries[place.countryIndex]
    const region = place.admin1Index === 65535 ? null : this.dataset.admin1[place.admin1Index]?.name
    return {
      geonameId: place.id,
      city: place.name,
      countryCode: country.code,
      countryName: country.name,
      distanceKm,
      ...(region ? { region, regionSource: 'candidate_admin1' as const } : {}),
    }
  }

  private versioned(result: GeoResult): GeoResult {
    return { ...result, datasetVersion: this.dataset.version, rulesVersion: this.dataset.rulesVersion }
  }

  resolve(latInput: unknown, lonInput: unknown, useCache = true): GeoResult {
    const valid = validateGps(latInput, lonInput)
    if ('status' in valid) return this.versioned(valid)
    const { lat, lon } = valid
    const key = `${this.dataset.version}|${this.dataset.rulesVersion}|${lat}|${lon}`
    if (useCache) {
      const cached = this.cache.get(key)
      if (cached) return cached
    }
    const result = this.resolveValid(lat, lon)
    if (useCache) {
      if (this.cache.size >= 1000) this.cache.clear()
      this.cache.set(key, result)
    }
    return result
  }

  private resolveValid(lat: number, lon: number): GeoResult {
    const location = locateCountry(this.dataset.boundaries, lon, lat)
    if (location.kind === 'ocean') return this.versioned({ status: 'no_match', reasonCode: 'ocean_or_unmapped_land' })
    if (location.kind === 'disputed') return this.versioned({ status: 'needs_confirmation', reasonCode: 'disputed_area' })
    if (location.kind === 'ambiguous') return this.versioned({ status: 'needs_confirmation', reasonCode: 'ambiguous_country' })
    if (location.kind === 'country' && location.countryIndex === undefined) throw new Error('Country location lacks an index')
    const countryIndex = location.countryIndex
    if (countryIndex === undefined) return this.versioned({ status: 'needs_confirmation', reasonCode: 'cartographic_boundary' })
    const country = this.dataset.countries[countryIndex]
    const ranked = this.prominenceForCountry(countryIndex, lat, lon)
      .filter((item) => withinDistanceKm(item.distanceKm, this.rules.maxCityDistanceKm))
    const eligible = ranked.filter((item) => withinDistanceKm(item.distanceKm, this.urbanRadiusKm(item.place.population)))
    if (eligible.length === 0) {
      return this.versioned({
        status: 'needs_confirmation',
        reasonCode: ranked.length > 0 ? 'distant_small_settlement' : 'no_nearby_city',
        candidate: ranked.length > 0 ? this.candidate(ranked[0]) : { countryCode: country.code, countryName: country.name },
      })
    }
    const candidate = this.candidate(eligible[0])
    const alternatives = eligible.slice(1).slice(0, this.rules.candidateLimit).map((item) => this.candidate(item))
    if (location.kind === 'boundary') {
      return this.versioned({ status: 'needs_confirmation', reasonCode: 'cartographic_boundary', candidate, alternatives })
    }
    const borderDistance = distanceToLandBoundaryKm(this.dataset.boundaries, lon, lat, this.rules.borderBufferKm)
    if (withinDistanceKm(borderDistance, this.rules.borderBufferKm)) {
      return this.versioned({ status: 'needs_confirmation', reasonCode: 'border_buffer', candidate, alternatives })
    }
    const competing = this.indexedNearest(
      this.globalIndex, lat, lon, 1,
      (placeIndex) => this.dataset.places[placeIndex].countryIndex !== countryIndex,
      ranked[0].distanceKm + this.rules.competingCountryGapKm + 1e-9,
    )[0]
    if (competing && withinDistanceKm(competing.distanceKm, ranked[0].distanceKm + this.rules.competingCountryGapKm)) {
      return this.versioned({ status: 'needs_confirmation', reasonCode: 'competing_country', candidate, alternatives })
    }
    return this.versioned({ status: 'suggested', candidate, alternatives })
  }

  clearCache(): void {
    this.cache.clear()
  }

  get cacheSize(): number {
    return this.cache.size
  }
}
