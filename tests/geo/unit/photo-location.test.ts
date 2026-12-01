import { describe, expect, it } from 'vitest'
import {
  acceptGeoResult,
  canUseSuggestion,
  countBatchApplicable,
  hideLocation,
  isBatchApplicable,
  requestLocation,
  setManualLocation,
  useSuggestion,
} from '../../../src/features/geo/photoLocation'
import type { PhotoLocation, PlaceCandidate } from '../../../src/features/geo/types'

const paris: PlaceCandidate = { geonameId: 1, city: 'Paris', countryCode: 'FR', countryName: 'France' }

describe('photo location state transitions', () => {
  it('G033/G037 drops a late result after a manual, accepted or hidden choice', () => {
    const loading = requestLocation({ choice: 'unset' }, 7)
    expect(loading).toMatchObject({ requestId: 7, result: { status: 'loading' } })

    const stale = acceptGeoResult(loading, 6, { status: 'suggested', candidate: paris })
    expect(stale).toEqual(loading)

    const accepted = useSuggestion(acceptGeoResult(loading, 7, { status: 'suggested', candidate: paris }))
    expect(accepted.choice).toBe('accepted')
    expect(acceptGeoResult(accepted, 7, { status: 'suggested', candidate: paris })).toBe(accepted)

    const manual = setManualLocation(loading, 'Eiffel Tower')
    expect(acceptGeoResult(manual, 7, { status: 'suggested', candidate: paris })).toBe(manual)

    const hidden = hideLocation(loading)
    expect(acceptGeoResult(hidden, 7, { status: 'suggested', candidate: paris })).toBe(hidden)
  })

  it('G033 never starts a request over a manual or accepted choice', () => {
    const manual: PhotoLocation = { choice: 'manual', manualLabel: 'Kyoto, Japan' }
    expect(requestLocation(manual, 2)).toBe(manual)
    const accepted: PhotoLocation = { choice: 'accepted', acceptedCandidate: paris }
    expect(requestLocation(accepted, 2)).toBe(accepted)
  })

  it('only accepts suggestions that include a candidate and a usable status', () => {
    expect(canUseSuggestion({ choice: 'unset', result: { status: 'suggested', candidate: paris } })).toBe(true)
    expect(canUseSuggestion({ choice: 'unset', result: { status: 'needs_confirmation', candidate: paris } })).toBe(true)
    expect(canUseSuggestion({ choice: 'unset', result: { status: 'no_match', candidate: paris } })).toBe(false)
    expect(canUseSuggestion({ choice: 'unset', result: { status: 'suggested' } })).toBe(false)
    expect(useSuggestion({ choice: 'unset', result: { status: 'suggested', candidate: paris } })).toMatchObject({
      choice: 'accepted',
      acceptedCandidate: paris,
    })
  })

  it('distinguishes an empty manual value (hidden) from a typed place', () => {
    expect(setManualLocation({ choice: 'unset' }, '   ')).toMatchObject({ choice: 'hidden', manualLabel: '' })
    expect(setManualLocation({ choice: 'unset' }, ' Kyoto, Japan ')).toMatchObject({
      choice: 'manual',
      manualLabel: ' Kyoto, Japan ',
    })
  })

  it('G035 applies only to selected, suggested, unset photos', () => {
    const photos = [
      { selectedForExport: true, location: { choice: 'unset' as const, result: { status: 'suggested' as const, candidate: paris } } },
      { selectedForExport: false, location: { choice: 'unset' as const, result: { status: 'suggested' as const, candidate: paris } } },
      { selectedForExport: true, location: { choice: 'manual' as const, manualLabel: 'Home' } },
      { selectedForExport: true, location: { choice: 'hidden' as const, result: { status: 'suggested' as const, candidate: paris } } },
      { selectedForExport: true, location: { choice: 'unset' as const, result: { status: 'needs_confirmation' as const, candidate: paris } } },
    ]
    expect(photos.filter(isBatchApplicable)).toHaveLength(1)
    expect(countBatchApplicable(photos)).toBe(1)
  })
})
