import type { LocationFormat, PhotoLocation, PlaceCandidate } from './types'

export function formatLocation(candidate: PlaceCandidate | undefined, format: LocationFormat): string | undefined {
  if (!candidate) return undefined
  const city = candidate.city?.trim()
  const country = candidate.countryName?.trim()
  if (format === 'custom') return undefined
  if (format === 'city_only') return city || undefined
  if (format === 'country_only') return country || undefined
  if (city && country) return `${city}, ${country}`
  return city || country || undefined
}

export function effectiveLocation(location: PhotoLocation | undefined, showLocation: boolean, format: LocationFormat): string | undefined {
  if (!location || !showLocation || location.choice === 'hidden' || location.choice === 'unset') return undefined
  if (location.choice === 'manual') return location.manualLabel?.trim() || undefined
  if (location.choice === 'accepted') return formatLocation(location.acceptedCandidate, format === 'custom' ? 'city_country' : format)
  return undefined
}
