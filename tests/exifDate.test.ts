import { describe, expect, it } from 'vitest'
import {
  buildExifDateTime,
  compareCalendarDates,
  formatDateEn,
  formatTimeEn,
  isValidCalendarDate,
  isValidDateInput,
  parseExifDate,
} from '@/utils/exifDate'

describe('parseExifDate', () => {
  it('keeps the camera local wall-clock value exactly', () => {
    const parsed = parseExifDate('2024:06:15 14:30:00')
    expect(parsed.ok).toBe(true)
    expect(parsed.date).toBe('2024-06-15')
    expect(parsed.time).toBe('14:30:00')
    expect(parsed.hasTime).toBe(true)
    expect(parsed.raw).toBe('2024:06:15 14:30:00')
  })

  it('accepts a date-only value without inventing a time', () => {
    const parsed = parseExifDate('2024-06-15')
    expect(parsed.ok).toBe(true)
    expect(parsed.date).toBe('2024-06-15')
    expect(parsed.time).toBeUndefined()
    expect(parsed.hasTime).toBe(false)
  })

  it('accepts a leap day in a leap year', () => {
    expect(parseExifDate('2024:02:29 08:00:00').ok).toBe(true)
  })

  it('rejects a leap day in a non-leap year', () => {
    const parsed = parseExifDate('2023:02:29 08:00:00')
    expect(parsed.ok).toBe(false)
    expect(parsed.reason).toBe('invalid_date')
  })

  it('rejects the all-zero placeholder written by unset cameras', () => {
    const parsed = parseExifDate('0000:00:00 00:00:00')
    expect(parsed.ok).toBe(false)
    expect(parsed.reason).toBe('invalid_date')
  })

  it('keeps a valid date but ignores an impossible time', () => {
    const parsed = parseExifDate('2024:06:15 25:00:00')
    expect(parsed.ok).toBe(true)
    expect(parsed.hasTime).toBe(false)
    expect(parsed.warning).toBe('invalid_time_ignored')
  })

  it('rejects empty and unsupported formats', () => {
    expect(parseExifDate('').reason).toBe('empty')
    expect(parseExifDate(undefined).ok).toBe(false)
    expect(parseExifDate('June 15 2024').reason).toBe('unsupported_format')
  })

  it('does not shift the calendar date across process timezones', () => {
    // This assertion is intentionally string-based: no Date object is involved.
    // The suite is also executed with TZ=America/Los_Angeles in the test docs.
    const parsed = parseExifDate('2024:06:15 23:59:59')
    expect(parsed.date).toBe('2024-06-15')
    expect(parsed.time).toBe('23:59:59')
  })
})

describe('EXIF date helpers', () => {
  it('builds EXIF datetime only when a real time exists', () => {
    expect(buildExifDateTime('2024-06-15', '14:30:00')).toBe('2024:06:15 14:30:00')
    expect(buildExifDateTime('2024-06-15', '14:30')).toBe('2024:06:15 14:30:00')
    expect(buildExifDateTime('2024-06-15', undefined)).toBeNull()
    expect(buildExifDateTime('2023-02-29', '10:00:00')).toBeNull()
  })

  it('formats English dates without timezone conversion', () => {
    expect(formatDateEn('2024-06-15')).toBe('June 15, 2024')
    expect(formatTimeEn('14:30:00')).toBe('14:30')
    expect(formatTimeEn(undefined)).toBe('')
  })

  it('compares calendar dates and validates inputs', () => {
    expect(compareCalendarDates('2024-06-15', '2024-07-15')).toBeLessThan(0)
    expect(compareCalendarDates('2024-06-15', '2024-06-15')).toBe(0)
    expect(compareCalendarDates('bad', '2024-06-15')).toBeNull()
    expect(isValidDateInput('2024-02-29')).toBe(true)
    expect(isValidDateInput('2023-02-29')).toBe(false)
    expect(isValidDateInput('')).toBe(false)
  })

  it('validates month lengths', () => {
    expect(isValidCalendarDate(2024, 2, 29)).toBe(true)
    expect(isValidCalendarDate(2023, 2, 29)).toBe(false)
    expect(isValidCalendarDate(2024, 4, 31)).toBe(false)
    expect(isValidCalendarDate(2024, 12, 31)).toBe(true)
  })
})
