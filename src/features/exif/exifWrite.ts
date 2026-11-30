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
      notes.push('拍摄日期/时间不是有效的 EXIF 格式，因此未写入。')
    }
  } else {
    notes.push('仅有日期：未编造拍摄时间，因此未写入 DateTimeOriginal。')
  }

  // piexifjs 1.0.6 has no OffsetTimeOriginal tag definition (0x9010).
  // The local wall-clock value itself is preserved, never timezone-shifted.
  notes.push(
    'piexifjs 1.0.6 不支持写入 OffsetTimeOriginal（标签不受支持）；本地墙上时间保持不变。',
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
