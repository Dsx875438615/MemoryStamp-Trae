import type { GeoResult, PhotoLocation, PlaceCandidate } from './types'

/**
 * Pure state transitions for one photo's place. Keeping them here makes the
 * "never overwrite a manual or cleared choice with a late async result" rule
 * testable and keeps App.tsx free of duplicated guards.
 */

export function requestLocation(location: PhotoLocation, requestId: number): PhotoLocation {
  // A typed place or an accepted candidate is an explicit user choice; only an
  // unset or hidden photo may be re-examined. Asking to detect again unhides it.
  if (location.choice === 'manual' || location.choice === 'accepted') return location
  return {
    ...location,
    choice: 'unset',
    manualLabel: undefined,
    requestId,
    result: { status: 'loading' },
  }
}

export function acceptGeoResult(location: PhotoLocation, requestId: number, result: GeoResult): PhotoLocation {
  if (location.requestId !== requestId || location.choice !== 'unset') return location
  return { ...location, result }
}

export function canUseSuggestion(location: PhotoLocation): boolean {
  const status = location.result?.status
  return Boolean(location.result?.candidate) && (status === 'suggested' || status === 'needs_confirmation')
}

export function useSuggestion(location: PhotoLocation): PhotoLocation {
  if (!canUseSuggestion(location) || !location.result?.candidate) return location
  return { ...location, choice: 'accepted', acceptedCandidate: location.result.candidate, manualLabel: undefined }
}

export function useCandidate(location: PhotoLocation, candidate: PlaceCandidate): PhotoLocation {
  return { ...location, choice: 'accepted', acceptedCandidate: candidate, manualLabel: undefined }
}

export function setManualLocation(location: PhotoLocation, text: string): PhotoLocation {
  if (!text.trim()) return { ...location, choice: 'hidden', manualLabel: '' }
  return { ...location, choice: 'manual', manualLabel: text, acceptedCandidate: undefined }
}

export function hideLocation(location: PhotoLocation): PhotoLocation {
  return { ...location, choice: 'hidden' }
}

export function resetLocation(location: PhotoLocation): PhotoLocation {
  return { ...location, choice: 'unset', manualLabel: undefined, acceptedCandidate: undefined }
}

type BatchApplicable = {
  selectedForExport: boolean
  location: PhotoLocation
}

export function isBatchApplicable(photo: BatchApplicable): boolean {
  return photo.selectedForExport
    && photo.location.choice === 'unset'
    && photo.location.result?.status === 'suggested'
    && Boolean(photo.location.result.candidate)
}

export function countBatchApplicable(photos: BatchApplicable[]): number {
  return photos.filter(isBatchApplicable).length
}
