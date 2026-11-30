import { describe, expect, it } from 'vitest'
import { metadataFromParsed } from '@/features/exif/readMetadata'

describe('metadataFromParsed', () => {
  it('keeps raw EXIF values and extracts GPS', () => {
    const metadata = metadataFromParsed({
      DateTimeOriginal: '2024:06:15 14:30:00',
      OffsetTimeOriginal: '+08:00',
      Orientation: 6,
      latitude: 35.0116,
      longitude: 135.7681,
      Make: 'Apple',
      Model: 'iPhone 15 Pro',
    })
    expect(metadata.status).toBe('valid')
    expect(metadata.rawDateTimeOriginal).toBe('2024:06:15 14:30:00')
    expect(metadata.parsedDate).toBe('2024-06-15')
    expect(metadata.parsedTime).toBe('14:30:00')
    expect(metadata.hasTime).toBe(true)
    expect(metadata.rawOffsetTimeOriginal).toBe('+08:00')
    expect(metadata.orientation).toBe(6)
    expect(metadata.gps).toEqual({ latitude: 35.0116, longitude: 135.7681 })
  })

  it('marks missing EXIF as missing and never fills a date', () => {
    expect(metadataFromParsed(undefined).status).toBe('missing')
    const empty = metadataFromParsed({})
    expect(empty.status).toBe('missing')
    expect(empty.parsedDate).toBeUndefined()
    expect(empty.orientation).toBe(1)
  })

  it('marks an unreadable DateTimeOriginal as invalid', () => {
    const metadata = metadataFromParsed({ DateTimeOriginal: 'not-a-date', Orientation: 1 })
    expect(metadata.status).toBe('invalid')
    expect(metadata.rawDateTimeOriginal).toBe('not-a-date')
    expect(metadata.parsedDate).toBeUndefined()
  })

  it('keeps the raw string when exifr returns an ISO-like value', () => {
    // Simulates a date-only EXIF value; the time must stay absent.
    const metadata = metadataFromParsed({ DateTimeOriginal: '2024-06-15' })
    expect(metadata.status).toBe('valid')
    expect(metadata.hasTime).toBe(false)
    expect(metadata.parsedTime).toBeUndefined()
  })

  it('ignores out-of-range GPS values', () => {
    expect(metadataFromParsed({ latitude: 200, longitude: 10 }).gps).toBeUndefined()
    expect(metadataFromParsed({ latitude: 10, longitude: 200 }).gps).toBeUndefined()
  })

  it('normalizes an invalid orientation to 1', () => {
    expect(metadataFromParsed({ Orientation: 42 }).orientation).toBe(1)
  })
})
