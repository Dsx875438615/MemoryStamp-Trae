import { formatDateZh, formatTime } from '@/utils/exifDate'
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
    let primary = formatDateZh(source.effectiveDate)
    if (settings.showTime && source.effectiveTime) {
      const time = formatTime(source.effectiveTime)
      if (time) primary = `${primary} · ${time}`
    }
    groups.push({ text: primary, role: 'primary' })
  } else if (!settings.showDate && settings.showTime && source.effectiveTime) {
    const time = formatTime(source.effectiveTime)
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
        '正在使用你手动输入的日期。水印和导出的拍摄日期字段都会使用这个值，而不是 EXIF。',
    })
  }

  if (input.metadataStatus === 'missing' && !input.manualDate) {
    notices.push({
      level: 'warning',
      message:
        '这张照片没有 DateTimeOriginal。文件修改时间不会被当作拍摄日期。',
    })
  }

  if (input.metadataStatus === 'invalid' && !input.manualDate) {
    notices.push({
      level: 'warning',
      message: `这张照片的 DateTimeOriginal 无法读取${
        input.rawDateTimeOriginal ? `（"${input.rawDateTimeOriginal}"）` : ''
      }。没有进行任何猜测。`,
    })
  }

  if (input.metadataStatus === 'parse_error' && !input.manualDate) {
    notices.push({
      level: 'warning',
      message: '无法解析 EXIF 元数据，因此没有可用的拍摄日期。',
    })
  }

  if (input.showDate && !input.manualDate && input.metadataStatus === 'valid' && !input.hasExifTime) {
    notices.push({
      level: 'info',
      message:
        '这张照片只有日历日期。水印会显示日期，但导出的 EXIF 不会写入拍摄时间。',
    })
  }

  if (input.showDate && !input.manualDate && input.metadataStatus !== 'valid') {
    notices.push({
      level: 'warning',
      message:
        '日期字段已开启，但没有可用日期。请手动输入日期，或关闭日期字段。',
    })
  }

  return notices
}
