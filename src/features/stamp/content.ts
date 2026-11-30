import { formatDateEn, formatTimeEn } from '@/utils/exifDate'
import type { StampTextGroup } from '@/features/render/layout'

export type DateOrigin = 'exif' | 'manual' | 'none'

export interface StampSource {
  /** Effective calendar date, YYYY-MM-DD. Never the current system date. */
  effectiveDate?: string
  /** Effective local time, HH:MM:SS. Only real or user-entered values. */
  effectiveTime?: string
  dateOrigin: DateOrigin
  locationLabel?: string
  customNote?: string
}

export interface StampSettings {
  template: 'minimal-white' | 'warm-diary' | 'dark-film'
  showDate: boolean
  showTime: boolean
  showLocation: boolean
  showNote: boolean
  jpegQuality: number
}

export interface ResolvedStamp {
  groups: StampTextGroup[]
  /** True when the date field is enabled but there is no trusted date. */
  dateMissing: boolean
}

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * Build the visible lines. Empty fields contribute nothing — never a
 * placeholder and never the current date (spec §7.2, §8.1, §8.3).
 */
export function resolveStampContent(source: StampSource, settings: StampSettings): ResolvedStamp {
  const groups: StampTextGroup[] = []
  const hasDate = Boolean(source.effectiveDate)
  const dateMissing = settings.showDate && !hasDate

  if (settings.showDate && source.effectiveDate) {
    let primary = formatDateEn(source.effectiveDate)
    if (settings.showTime && source.effectiveTime) {
      const time = formatTimeEn(source.effectiveTime)
      if (time) primary = `${primary} · ${time}`
    }
    groups.push({ text: primary, role: 'primary' })
  } else if (!settings.showDate && settings.showTime && source.effectiveTime) {
    const time = formatTimeEn(source.effectiveTime)
    if (time) groups.push({ text: time, role: 'primary' })
  }

  const location = clean(source.locationLabel)
  if (settings.showLocation && location) {
    groups.push({ text: location, role: 'secondary' })
  }

  const note = clean(source.customNote)
  if (settings.showNote && note) {
    groups.push({ text: note, role: 'secondary' })
  }

  return { groups, dateMissing }
}

export interface DateNotice {
  level: 'info' | 'warning'
  message: string
}

/**
 * Honest messaging about date provenance. File modified time is never
 * presented as a capture date.
 */
export function buildDateNotices(input: {
  metadataStatus: 'valid' | 'missing' | 'invalid' | 'parse_error'
  rawDateTimeOriginal?: string
  hasExifTime: boolean
  manualDate?: string
  manualTime?: string
  showDate: boolean
}): DateNotice[] {
  const notices: DateNotice[] = []

  if (input.manualDate) {
    notices.push({
      level: 'info',
      message:
        'Using the date you entered manually. This value (not EXIF) is used for the watermark and for the exported shooting-date field.',
    })
  }

  if (input.metadataStatus === 'missing' && !input.manualDate) {
    notices.push({
      level: 'warning',
      message:
        'No DateTimeOriginal found in this photo. The file modified time is not used as a capture date.',
    })
  }

  if (input.metadataStatus === 'invalid' && !input.manualDate) {
    notices.push({
      level: 'warning',
      message: `The photo has an unreadable DateTimeOriginal${
        input.rawDateTimeOriginal ? ` ("${input.rawDateTimeOriginal}")` : ''
      }. Nothing has been guessed.`,
    })
  }

  if (input.metadataStatus === 'parse_error' && !input.manualDate) {
    notices.push({
      level: 'warning',
      message: 'EXIF metadata could not be parsed. No capture date is available.',
    })
  }

  if (input.showDate && !input.manualDate && input.metadataStatus === 'valid' && !input.hasExifTime) {
    notices.push({
      level: 'info',
      message:
        'This photo only has a calendar date. The date is shown in the watermark, and no shooting time will be written to the exported EXIF.',
    })
  }

  if (input.showDate && !input.manualDate && input.metadataStatus !== 'valid') {
    notices.push({
      level: 'warning',
      message:
        'The date field is enabled but no date is available. Enter a date manually or turn the date field off.',
    })
  }

  return notices
}
