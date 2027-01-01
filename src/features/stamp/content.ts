import type { StampTextGroup } from '@/features/render/layout'
import type { TemplateId } from '@/features/render/templates'
import type { LocationFormat } from '@/features/geo/types'
import {
  computeBabyAge,
  formatBabyAge,
  type BabyAge,
  type BabyAgeError,
} from '@/features/babyAge/babyAge'
import {
  formatDisplayDate,
  formatDisplayTime,
  type DateFormatId,
  type OutputLang,
  type TimeFormatId,
} from '@/features/date/displayDate'

export type DateOrigin = 'exif' | 'manual' | 'none'

export interface StampSource {
  /** Effective calendar date, YYYY-MM-DD. Never the current system date. */
  effectiveDate?: string
  /** Effective local time, HH:MM:SS. Only real or user-entered values. */
  effectiveTime?: string
  dateOrigin: DateOrigin
  locationLabel?: string
  gps?: { latitude: number; longitude: number }
}

export interface StampSettings {
  template: TemplateId
  showDate: boolean
  showTime: boolean
  showLocation: boolean
  showBabyAge: boolean
  showNickname: boolean
  showNote: boolean
  showCoordinates: boolean
  babyBirthDate?: string
  nickname?: string
  customNote?: string
  dateFormat: DateFormatId
  timeFormat: TimeFormatId
  ageFormat: 'long' | 'short'
  locationFormat: LocationFormat
  /** Language of the words on the photo; the UI language is independent. */
  outputLang: OutputLang
  jpegQuality: number
  /** 每个模板各自覆盖的颜色（CR-005 颜色自定义）。 */
  templateColors?: Partial<Record<TemplateId, string>>
}

export const DEFAULT_STAMP_SETTINGS: StampSettings = {
  template: 'signature',
  showDate: true,
  showTime: false,
  showLocation: false,
  showBabyAge: false,
  showNickname: false,
  showNote: false,
  showCoordinates: false,
  babyBirthDate: '',
  nickname: '',
  customNote: '',
  dateFormat: 'month-d-year',
  timeFormat: '12h',
  ageFormat: 'long',
  locationFormat: 'city_country',
  outputLang: 'en',
  jpegQuality: 0.92,
}

export interface ResolvedStamp {
  groups: StampTextGroup[]
  /** True when the date field is enabled but there is no trusted date. */
  dateMissing: boolean
  age?: BabyAge
  ageError?: BabyAgeError
}

export interface ResolvedAge {
  age?: BabyAge
  error?: BabyAgeError
}

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

export function resolveAge(source: StampSource, settings: StampSettings): ResolvedAge {
  if (!settings.showBabyAge) return {}
  if (!settings.babyBirthDate) return { error: 'invalid_birth_date' }
  const result = computeBabyAge(settings.babyBirthDate, source.effectiveDate)
  if (!result.ok) return { error: result.reason }
  return { age: result.age }
}

export function formatCoordinates(gps: { latitude: number; longitude: number }): string {
  const latDir = gps.latitude >= 0 ? 'N' : 'S'
  const lonDir = gps.longitude >= 0 ? 'E' : 'W'
  return `${Math.abs(gps.latitude).toFixed(5)}° ${latDir}, ${Math.abs(gps.longitude).toFixed(5)}° ${lonDir}`
}

/**
 * Build the visible lines. Empty fields contribute nothing — never a
 * placeholder and never the current date (spec §7.2, §8.1, §8.3).
 *
 * 每个 group 带 `field` 让模板层能按语义识别字段，不再靠 role 猜测。
 * date + time 合并成同一个 primary group（field='date'）保持 Signature 等
 * 模板左栏紧凑单行排版；模板层需要纯日期时自行剥离（Retro）。
 */
export function resolveStampContent(source: StampSource, settings: StampSettings): ResolvedStamp {
  const groups: StampTextGroup[] = []
  const hasDate = Boolean(source.effectiveDate)
  const dateMissing = settings.showDate && !hasDate
  const { age, error: ageError } = resolveAge(source, settings)

  const outputLang = settings.outputLang
  if (settings.showDate && source.effectiveDate) {
    let primary = formatDisplayDate(source.effectiveDate, settings.dateFormat, outputLang)
    if (settings.showTime && source.effectiveTime) {
      const time = formatDisplayTime(source.effectiveTime, settings.timeFormat, outputLang)
      if (time) primary = `${primary} · ${time}`
    }
    groups.push({ text: primary, role: 'primary', field: 'date', calendarDate: source.effectiveDate })
  } else if (!settings.showDate && settings.showTime && source.effectiveTime) {
    const time = formatDisplayTime(source.effectiveTime, settings.timeFormat, outputLang)
    if (time) groups.push({ text: time, role: 'primary', field: 'time' })
  }

  if (age) {
    groups.push({ text: formatBabyAge(age, settings.ageFormat, outputLang), role: 'primary', field: 'age' })
  }

  const location = clean(source.locationLabel)
  if (settings.showLocation && location) {
    groups.push({ text: location, role: 'secondary', field: 'location' })
  }

  const nickname = clean(settings.nickname)
  if (settings.showNickname && nickname) {
    groups.push({ text: nickname, role: 'secondary', field: 'nickname' })
  }

  const note = clean(settings.customNote)
  if (settings.showNote && note) {
    groups.push({ text: note, role: 'secondary', field: 'note' })
  }

  if (settings.showCoordinates && source.gps) {
    groups.push({ text: formatCoordinates(source.gps), role: 'secondary', field: 'coordinates' })
  }

  return { groups, dateMissing, age, ageError }
}

/**
 * 模板级语义过滤（CR-005 修复 D3）：
 * - Retro 只保留 date 字段；其他字段（含 age / location / 昵称 / 坐标）一律
 *   被忽略，确保叠印区只有日期。filter 之后仍保留 date + time 的合并文本，
 *   Retro 渲染层再用 `split(' · ')[0]` 剥离时间。
 * - 外框模板保留全部字段。
 */
export function filterGroupsForTemplate(groups: StampTextGroup[], template: TemplateId): StampTextGroup[] {
  if (template === 'retro') {
    return groups.filter((g) => g.field === 'date')
  }
  return groups
}

export type NoticeCode =
  | 'manual_date'
  | 'missing_date'
  | 'invalid_date'
  | 'parse_error'
  | 'date_only'
  | 'date_required'
  | 'time_missing'
  | 'location_empty'
  | 'age_needs_birthday'
  | 'age_before_birth'
  | 'age_needs_photo_date'

export interface StampNotice {
  level: 'info' | 'warning'
  code: NoticeCode
  message: string
}

/**
 * Honest messaging about date provenance. File modified time is never
 * presented as a capture date.
 */
export function buildStampNotices(input: {
  metadataStatus: 'valid' | 'missing' | 'invalid' | 'parse_error'
  rawDateTimeOriginal?: string
  hasExifTime: boolean
  manualDate?: string
  manualTime?: string
  showDate: boolean
  showTime: boolean
  effectiveTime?: string
  showLocation: boolean
  locationLabel?: string
  showBabyAge: boolean
  babyBirthDate?: string
  effectiveDate?: string
}): StampNotice[] {
  const notices: StampNotice[] = []

  if (input.manualDate) {
    notices.push({
      level: 'info',
      code: 'manual_date',
      message:
        "Using the date you entered. The stamp and the exported capture date use this value instead of the photo's EXIF.",
    })
  }

  if (input.metadataStatus === 'missing' && !input.manualDate) {
    notices.push({
      level: 'warning',
      code: 'missing_date',
      message:
        "This photo has no capture date in its EXIF. The file's modified date is never used as a capture date.",
    })
  }

  if (input.metadataStatus === 'invalid' && !input.manualDate) {
    notices.push({
      level: 'warning',
      code: 'invalid_date',
      message: `The capture date in this photo could not be read${
        input.rawDateTimeOriginal ? ` ("${input.rawDateTimeOriginal}")` : ''
      }. Nothing was guessed.`,
    })
  }

  if (input.metadataStatus === 'parse_error' && !input.manualDate) {
    notices.push({
      level: 'warning',
      code: 'parse_error',
      message: "This photo's EXIF metadata could not be read, so there is no capture date.",
    })
  }

  if (input.showDate && !input.manualDate && input.metadataStatus === 'valid' && !input.hasExifTime) {
    notices.push({
      level: 'info',
      code: 'date_only',
      message:
        'This photo has a calendar date but no time. The stamp shows the date, and the exported file will not contain an invented capture time.',
    })
  }

  if (
    input.showDate &&
    !input.manualDate &&
    input.metadataStatus === 'valid' &&
    !input.effectiveDate
  ) {
    notices.push({
      level: 'warning',
      code: 'date_required',
      message: 'The date field is on, but this photo has no date. Add a date, or turn the date field off.',
    })
  }

  if (input.showTime && !input.effectiveTime) {
    notices.push({
      level: 'warning',
      code: 'time_missing',
      message: 'Time is on, but there is no trustworthy time for this photo. No time will be added.',
    })
  }

  if (input.showLocation && !clean(input.locationLabel)) {
    notices.push({
      level: 'info',
      code: 'location_empty',
      message: 'The location field is on but empty, so no location will appear.',
    })
  }

  if (input.showBabyAge) {
    if (!input.babyBirthDate) {
      notices.push({
        level: 'info',
        code: 'age_needs_birthday',
        message: "Add a birthday in the style settings to show your child's age.",
      })
    } else if (input.effectiveDate) {
      const age = computeBabyAge(input.babyBirthDate, input.effectiveDate)
      if (!age.ok && age.reason === 'photo_before_birth') {
        notices.push({
          level: 'warning',
          code: 'age_before_birth',
          message: 'This photo is dated before the birthday, so no age will be shown.',
        })
      } else if (!age.ok && age.reason === 'invalid_birth_date') {
        notices.push({
          level: 'warning',
          code: 'age_needs_birthday',
          message: 'The birthday is not a valid date, so no age will be shown.',
        })
      }
    } else {
      notices.push({
        level: 'info',
        code: 'age_needs_photo_date',
        message: 'Add a date to this photo to show an age.',
      })
    }
  }

  return notices
}
