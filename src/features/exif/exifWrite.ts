import piexif from 'piexifjs'
import { isValidCalendarDate } from '@/utils/exifDate'

export interface ExportExifInput {
  /** Full, validated wire-format value: YYYY:MM:DD HH:MM:SS. */
  exifDateTime?: string | null
  /** False when the photo only has a calendar date (time must not be invented). */
  includeDateTime: boolean
}

export interface ExportExifPayload {
  /** Binary EXIF APP1 payload (starting with "Exif\0\0"), or null when nothing to write. */
  bytes: string | null
  orientationWritten: boolean
  dateTimeOriginalWritten: boolean
  notes: string[]
}

const EXIF_DATETIME_PATTERN = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/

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

  if (input.includeDateTime && input.exifDateTime) {
    if (isValidExifDateTimeString(input.exifDateTime)) {
      exifIfd[piexif.ExifIFD.DateTimeOriginal] = input.exifDateTime
      dateTimeOriginalWritten = true
    } else {
      notes.push('The shooting date/time was not valid EXIF format, so it was not written.')
    }
  } else {
    notes.push('Date only: no shooting time was invented, so DateTimeOriginal was not written.')
  }

  // piexifjs 1.0.6 has no OffsetTimeOriginal tag definition (0x9010).
  // The local wall-clock value itself is preserved, never timezone-shifted.
  notes.push(
    'OffsetTimeOriginal is not written by piexifjs 1.0.6 (tag unsupported); the local wall-clock value is preserved unchanged.',
  )

  const bytes = piexif.dump({
    '0th': zeroth,
    Exif: exifIfd,
    GPS: {},
  })

  return {
    bytes,
    orientationWritten: true,
    dateTimeOriginalWritten,
    notes,
  }
}
