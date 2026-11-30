import { describe, expect, it } from 'vitest'
import { buildDateNotices, resolveStampContent, type StampSettings } from '@/features/stamp/content'

const settings: StampSettings = {
  template: 'minimal-white',
  showDate: true,
  showTime: false,
  showLocation: false,
  showNote: false,
  jpegQuality: 0.92,
}

describe('resolveStampContent', () => {
  it('renders the date, optional time, location and note in order', () => {
    const result = resolveStampContent(
      {
        effectiveDate: '2024-06-15',
        effectiveTime: '14:30:00',
        dateOrigin: 'exif',
        locationLabel: 'Kyoto, Japan',
        customNote: 'First trip',
      },
      { ...settings, showTime: true, showLocation: true, showNote: true },
    )
    expect(result.groups).toEqual([
      { text: 'June 15, 2024 · 14:30', role: 'primary' },
      { text: 'Kyoto, Japan', role: 'secondary' },
      { text: 'First trip', role: 'secondary' },
    ])
    expect(result.dateMissing).toBe(false)
  })

  it('does not create placeholders for empty location or note', () => {
    const result = resolveStampContent(
      {
        effectiveDate: '2024-06-15',
        dateOrigin: 'exif',
        locationLabel: '   ',
        customNote: '',
      },
      { ...settings, showLocation: true, showNote: true },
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
    expect(withDate.groups[0].text).toBe('June 15, 2024 · 08:05')

    const timeOnly = resolveStampContent(
      { effectiveDate: '2024-06-15', effectiveTime: '08:05:00', dateOrigin: 'exif' },
      { ...settings, showDate: false, showTime: true },
    )
    expect(timeOnly.groups).toEqual([{ text: '08:05', role: 'primary' }])
  })
})

describe('buildDateNotices', () => {
  it('says clearly that file modified time is not used', () => {
    const notices = buildDateNotices({
      metadataStatus: 'missing',
      hasExifTime: false,
      showDate: true,
    })
    const text = notices.map((notice) => notice.message).join(' ')
    expect(text).toContain('file modified time is not used')
    expect(text).toContain('no date is available')
  })

  it('does not claim a missing date when the user entered one', () => {
    const notices = buildDateNotices({
      metadataStatus: 'missing',
      hasExifTime: false,
      manualDate: '2024-06-15',
      showDate: true,
    })
    expect(notices).toHaveLength(1)
    expect(notices[0].level).toBe('info')
    expect(notices[0].message).toContain('manually')
  })

  it('explains the date-only EXIF limitation', () => {
    const notices = buildDateNotices({
      metadataStatus: 'valid',
      hasExifTime: false,
      showDate: true,
    })
    expect(notices.some((notice) => notice.message.includes('no shooting time will be written'))).toBe(true)
  })

  it('reports an invalid raw value without guessing', () => {
    const notices = buildDateNotices({
      metadataStatus: 'invalid',
      rawDateTimeOriginal: '0000:00:00 00:00:00',
      hasExifTime: false,
      showDate: true,
    })
    const text = notices.map((notice) => notice.message).join(' ')
    expect(text).toContain('unreadable DateTimeOriginal')
    expect(text).toContain('Nothing has been guessed')
  })
})
