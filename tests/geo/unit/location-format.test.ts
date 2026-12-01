import { describe, expect, it } from 'vitest'
import { effectiveLocation, formatLocation } from '../../../src/features/geo/location-format'
import { choosePreferredEnglishAlias, selectDisplayName } from '../../../scripts/geo/names.mjs'
import type { PhotoLocation, PlaceCandidate } from '../../../src/features/geo/types'

const paris: PlaceCandidate = { geonameId: 1, city: 'Paris', countryCode: 'FR', countryName: 'France' }

describe('location formatting and name provenance', () => {
  it('G011 selects only preferred English aliases deterministically and preserves Unicode/main/ASCII fallback rules', () => {
    let alias = choosePreferredEnglishAlias(undefined, ' München ', 20)
    alias = choosePreferredEnglishAlias(alias, 'Munich', 10)
    alias = choosePreferredEnglishAlias(alias, 'Munich City', 10)
    expect(alias).toEqual({ name: 'Munich', alternateId: 10 })
    expect(selectDisplayName('München', 'Munchen', alias?.name)).toEqual({ name: 'Munich', nameSource: 'preferred_english' })
    expect(selectDisplayName('東京', 'Tokyo')).toEqual({ name: '東京', nameSource: 'geonames_main' })
    expect(selectDisplayName('', 'Tokyo')).toEqual({ name: 'Tokyo', nameSource: 'ascii_fallback' })
    expect(() => selectDisplayName('', '')).toThrow()
  })

  it('G012 never emits empty commas, undefined or unreliable region values', () => {
    expect(formatLocation(paris, 'city_country')).toBe('Paris, France')
    expect(formatLocation(paris, 'city_only')).toBe('Paris')
    expect(formatLocation(paris, 'country_only')).toBe('France')
    expect(formatLocation({ countryCode: 'FR', countryName: 'France' }, 'city_country')).toBe('France')
    expect(formatLocation({ countryCode: 'FR', countryName: 'France' }, 'city_only')).toBeUndefined()
    expect(formatLocation({ ...paris, region: 'Île-de-France', regionSource: 'candidate_admin1' }, 'city_country')).toBe('Paris, France')
    expect(formatLocation(undefined, 'city_country')).toBeUndefined()
  })

  it('protects manual/hidden/unset choices and requires the display switch', () => {
    const manual: PhotoLocation = { choice: 'manual', manualLabel: 'Eiffel Tower, Paris' }
    const accepted: PhotoLocation = { choice: 'accepted', acceptedCandidate: paris }
    expect(effectiveLocation(manual, true, 'custom')).toBe('Eiffel Tower, Paris')
    expect(effectiveLocation(manual, false, 'custom')).toBeUndefined()
    expect(effectiveLocation(accepted, true, 'city_country')).toBe('Paris, France')
    expect(effectiveLocation({ choice: 'hidden', result: { status: 'suggested', candidate: paris } }, true, 'city_country')).toBeUndefined()
    expect(effectiveLocation({ choice: 'unset', result: { status: 'suggested', candidate: paris } }, true, 'city_country')).toBeUndefined()
  })
})
