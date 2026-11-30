import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STAMP_SETTINGS,
  buildStampNotices,
  resolveStampContent,
  type StampSettings,
} from '@/features/stamp/content'

const settings: StampSettings = { ...DEFAULT_STAMP_SETTINGS }

describe('resolveStampContent', () => {
  it('renders the date, optional time, age, location, nickname and note in order', () => {
    const result = resolveStampContent(
      {
        effectiveDate: '2024-06-15',
        effectiveTime: '14:30:00',
        dateOrigin: 'exif',
        locationLabel: 'Kyoto, Japan',
      },
      {
        ...settings,
        showTime: true,
        showBabyAge: true,
        babyBirthDate: '2022-02-12',
        showLocation: true,
        showNickname: true,
        nickname: 'Emma',
        showNote: true,
        customNote: 'First trip',
      },
    )
    expect(result.groups).toEqual([
      { text: 'June 15, 2024 · 2:30 PM', role: 'primary' },
      { text: '2 Years, 4 Months, 3 Days', role: 'primary' },
      { text: 'Kyoto, Japan', role: 'secondary' },
      { text: 'Emma', role: 'secondary' },
      { text: 'First trip', role: 'secondary' },
    ])
    expect(result.dateMissing).toBe(false)
    expect(result.age?.years).toBe(2)
  })

  it('does not create placeholders for empty location, nickname or note', () => {
    const result = resolveStampContent(
      {
        effectiveDate: '2024-06-15',
        dateOrigin: 'exif',
        locationLabel: '   ',
      },
      { ...settings, showLocation: true, showNickname: true, showNote: true },
    )
    expect(result.groups).toHaveLength(1)
    expect(result.groups[0].text).toBe('June 15, 2024')
  })

  it('flags a missing date instead of showing the current date', () => {
    const result = resolveStampContent(
      { dateOrigin: 'none', effectiveDate: undefined },
      { ...settings, showLocation: true },
    )
    expect(result.groups).toHaveLength(0)
    expect(result.dateMissing).toBe(true)
  })

  it('shows time alone only when the date field is off', () => {
    const withDate = resolveStampContent(
      { effectiveDate: '2024-06-15', effectiveTime: '08:05:00', dateOrigin: 'exif' },
      { ...settings, showTime: true },
    )
    expect(withDate.groups[0].text).toBe('June 15, 2024 · 8:05 AM')

    const timeOnly = resolveStampContent(
      { effectiveDate: '2024-06-15', effectiveTime: '08:05:00', dateOrigin: 'exif' },
      { ...settings, showDate: false, showTime: true },
    )
    expect(timeOnly.groups).toEqual([{ text: '8:05 AM', role: 'primary' }])
  })

  it('never renders an age before the birthday', () => {
    const result = resolveStampContent(
      { effectiveDate: '2024-06-14', dateOrigin: 'exif' },
      { ...settings, showBabyAge: true, babyBirthDate: '2024-06-15' },
    )
    // The date itself is still valid and stays visible; only the age is omitted.
    expect(result.groups).toEqual([{ text: 'June 14, 2024', role: 'primary' }])
    expect(result.ageError).toBe('photo_before_birth')
  })

  it('shows coordinates only when explicitly enabled', () => {
    const gps = { latitude: 35.0116, longitude: 135.7681 }
    const hidden = resolveStampContent(
      { effectiveDate: '2024-06-15', dateOrigin: 'exif', gps },
      settings,
    )
    expect(hidden.groups).toHaveLength(1)

    const shown = resolveStampContent(
      { effectiveDate: '2024-06-15', dateOrigin: 'exif', gps },
      { ...settings, showCoordinates: true },
    )
    expect(shown.groups[1]).toEqual({
      text: '35.01160° N, 135.76810° E',
      role: 'secondary',
    })
  })
})

describe('buildStampNotices', () => {
  const base = {
    metadataStatus: 'missing' as const,
    hasExifTime: false,
    showDate: true,
    showTime: false,
    showLocation: false,
    showBabyAge: false,
  }

  it('says clearly that file modified time is not used', () => {
    const notices = buildStampNotices(base)
    const text = notices.map((notice) => notice.message).join(' ')
    expect(text).toContain('modified date is never used as a capture date')
    expect(text).toContain('no capture date')
  })

  it('does not claim a missing date when the user entered one', () => {
    const notices = buildStampNotices({
      ...base,
      manualDate: '2024-06-15',
    })
    expect(notices.filter((notice) => notice.code === 'manual_date')).toHaveLength(1)
    expect(notices.some((notice) => notice.code === 'missing_date')).toBe(false)
  })

  it('explains the date-only EXIF limitation', () => {
    const notices = buildStampNotices({
      ...base,
      metadataStatus: 'valid',
      hasExifTime: false,
      showDate: true,
    })
    expect(notices.some((notice) => notice.code === 'date_only')).toBe(true)
  })

  it('reports an invalid raw value without guessing', () => {
    const notices = buildStampNotices({
      ...base,
      metadataStatus: 'invalid',
      rawDateTimeOriginal: '0000:00:00 00:00:00',
    })
    const text = notices.map((notice) => notice.message).join(' ')
    expect(text).toContain('could not be read')
    expect(text).toContain('Nothing was guessed')
  })

  it('explains age failures', () => {
    const before = buildStampNotices({
      ...base,
      metadataStatus: 'valid',
      effectiveDate: '2024-06-14',
      showBabyAge: true,
      babyBirthDate: '2024-06-15',
    })
    expect(before.some((notice) => notice.code === 'age_before_birth')).toBe(true)

    const noBirthday = buildStampNotices({
      ...base,
      metadataStatus: 'valid',
      effectiveDate: '2024-06-15',
      showBabyAge: true,
    })
    expect(noBirthday.some((notice) => notice.code === 'age_needs_birthday')).toBe(true)
  })
})
