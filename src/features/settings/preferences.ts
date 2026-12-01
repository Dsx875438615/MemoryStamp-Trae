import { DEFAULT_STAMP_SETTINGS, type StampSettings } from '@/features/stamp/content'
import type { DateFormatId, OutputLang, TimeFormatId } from '@/features/date/displayDate'
import { OUTPUT_LANGS } from '@/features/date/displayDate'
import type { TemplateId } from '@/features/render/templates'
import type { LocationFormat } from '@/features/geo/types'

export const PREFERENCES_KEY = 'memorystamp.preferences.v1'

const TEMPLATE_IDS: TemplateId[] = ['minimal-white', 'warm-diary', 'dark-film']
const DATE_FORMATS: DateFormatId[] = ['month-d-year', 'day-month-year', 'iso', 'month-short']
const TIME_FORMATS: TimeFormatId[] = ['12h', '24h']
const LOCATION_FORMATS: LocationFormat[] = ['city_country', 'city_only', 'country_only', 'custom']

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value.slice(0, 160) : fallback
}

/**
 * Only preferences are persisted. Photos, filenames, EXIF and GPS never touch
 * localStorage (spec §6.3, §11).
 */
export function normalizePreferences(value: unknown): StampSettings {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const template = TEMPLATE_IDS.includes(source.template as TemplateId)
    ? (source.template as TemplateId)
    : DEFAULT_STAMP_SETTINGS.template
  const dateFormat = DATE_FORMATS.includes(source.dateFormat as DateFormatId)
    ? (source.dateFormat as DateFormatId)
    : DEFAULT_STAMP_SETTINGS.dateFormat
  const timeFormat = TIME_FORMATS.includes(source.timeFormat as TimeFormatId)
    ? (source.timeFormat as TimeFormatId)
    : DEFAULT_STAMP_SETTINGS.timeFormat
  const locationFormat = LOCATION_FORMATS.includes(source.locationFormat as LocationFormat)
    ? (source.locationFormat as LocationFormat)
    : DEFAULT_STAMP_SETTINGS.locationFormat
  const ageFormat = source.ageFormat === 'short' ? 'short' : 'long'
  const outputLang = OUTPUT_LANGS.includes(source.outputLang as OutputLang)
    ? (source.outputLang as OutputLang)
    : DEFAULT_STAMP_SETTINGS.outputLang
  const quality =
    typeof source.jpegQuality === 'number' && source.jpegQuality >= 0.6 && source.jpegQuality <= 1
      ? source.jpegQuality
      : DEFAULT_STAMP_SETTINGS.jpegQuality

  return {
    template,
    showDate: bool(source.showDate, DEFAULT_STAMP_SETTINGS.showDate),
    showTime: bool(source.showTime, DEFAULT_STAMP_SETTINGS.showTime),
    showLocation: bool(source.showLocation, DEFAULT_STAMP_SETTINGS.showLocation),
    showBabyAge: bool(source.showBabyAge, DEFAULT_STAMP_SETTINGS.showBabyAge),
    showNickname: bool(source.showNickname, DEFAULT_STAMP_SETTINGS.showNickname),
    showNote: bool(source.showNote, DEFAULT_STAMP_SETTINGS.showNote),
    showCoordinates: bool(source.showCoordinates, DEFAULT_STAMP_SETTINGS.showCoordinates),
    babyBirthDate: text(source.babyBirthDate, ''),
    nickname: text(source.nickname, ''),
    customNote: text(source.customNote, ''),
    dateFormat,
    timeFormat,
    ageFormat,
    locationFormat,
    outputLang,
    jpegQuality: quality,
  }
}

export function loadPreferences(storage?: Storage): StampSettings {
  if (!storage) return { ...DEFAULT_STAMP_SETTINGS }
  try {
    const raw = storage.getItem(PREFERENCES_KEY)
    if (!raw) return { ...DEFAULT_STAMP_SETTINGS }
    return normalizePreferences(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_STAMP_SETTINGS }
  }
}

export function savePreferences(settings: StampSettings, storage?: Storage): void {
  if (!storage) return
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(settings))
  } catch {
    // Storage can be full or blocked (private mode); preferences are optional.
  }
}

export function browserStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined
  } catch {
    return undefined
  }
}
