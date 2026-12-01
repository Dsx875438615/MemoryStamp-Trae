import piexif from 'piexifjs'
import { isValidCalendarDate } from '@/utils/exifDate'

export interface ExportExifInput {
  /** Full, validated wire-format value: YYYY:MM:DD HH:MM:SS. */
  exifDateTime?: string | null
  /** False when the photo only has a calendar date (time must not be invented). */
  includeDateTime: boolean
  /** Raw EXIF OffsetTimeOriginal from the source photo, e.g. "+08:00". */
  offsetTimeOriginal?: string | null
}

export interface ExportExifPayload {
  /** Binary EXIF APP1 payload (starting with "Exif\0\0"), or null when nothing to write. */
  bytes: string | null
  orientationWritten: boolean
  dateTimeOriginalWritten: boolean
  offsetTimeOriginalWritten: boolean
  notes: string[]
}

const EXIF_DATETIME_PATTERN = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/
export const OFFSET_TIME_ORIGINAL_TAG = 0x9011
const OFFSET_TIME_PATTERN = /^([+-])(\d{2}):([0-5]\d)$/

// piexifjs 1.0.6 does not ship the Exif 2.3 OffsetTimeOriginal definition.
// Registering the ASCII tag lets its dump()/load() round-trip the raw value
// without translating the local wall-clock time or inventing a timezone.
piexif.TAGS.Exif[OFFSET_TIME_ORIGINAL_TAG] = {
  name: 'OffsetTimeOriginal',
  type: 'Ascii',
}

export function isValidOffsetTimeOriginal(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = value.trim().match(OFFSET_TIME_PATTERN)
  if (!match) return false
  const hours = Number(match[2])
  return hours <= 14
}

export function isValidExifDateTimeString(value: string): boolean {
  const m = value.match(EXIF_DATETIME_PATTERN)
  if (!m) return false
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const hour = Number(m[4])
  const minute = Number(m[5])
  const second = Number(m[6])
  if (!isValidCalendarDate(year, month, day)) return false
  return hour <= 23 && minute <= 59 && second <= 59
}

/**
 * Build a fresh, minimal EXIF block. This deliberately does NOT copy the
 * source EXIF: GPS, serial numbers, owner names, camera details and maker
 * notes are dropped by construction.
 *
 * Orientation is always written as 1 because the pixels have already been
 * rotated into their upright orientation on the canvas.
 */
export function buildExportExifDump(input: ExportExifInput): ExportExifPayload {
  const notes: string[] = []

  const zeroth: Record<number, unknown> = {
    [piexif.ImageIFD.Orientation]: 1,
  }

  const exifIfd: Record<number, unknown> = {}
  let dateTimeOriginalWritten = false
  let offsetTimeOriginalWritten = false

  if (input.includeDateTime && input.exifDateTime) {
    if (isValidExifDateTimeString(input.exifDateTime)) {
      exifIfd[piexif.ExifIFD.DateTimeOriginal] = input.exifDateTime
      dateTimeOriginalWritten = true
      // The offset only has meaning next to a real local capture time. It is
      // copied verbatim; no timezone conversion or normalization is applied.
      const offset = input.offsetTimeOriginal?.trim()
      if (isValidOffsetTimeOriginal(offset)) {
        exifIfd[OFFSET_TIME_ORIGINAL_TAG] = offset
        offsetTimeOriginalWritten = true
      } else if (offset) {
        notes.push('The source timezone offset was not valid EXIF form, so it was not written.')
      } else {
        notes.push('The source photo has no OffsetTimeOriginal; no timezone was added.')
      }
    } else {
      notes.push('The capture date/time was not in valid EXIF form, so it was not written.')
    }
  } else {
    notes.push('Date only: no capture time was invented, so DateTimeOriginal and its offset were not written.')
  }

  const bytes = piexif.dump({
    '0th': zeroth,
    Exif: exifIfd,
    GPS: {},
  })

  return {
    bytes,
    orientationWritten: true,
    dateTimeOriginalWritten,
    offsetTimeOriginalWritten,
    notes,
  }
}
