/**
 * Calendar-based baby/toddler age.
 *
 * Rules from the product spec §9:
 *  - never use `days / 30`;
 *  - month-end anniversaries clamp to the last day of the target month;
 *  - a Feb 29 birthday becomes Feb 28 in non-leap years (turns 1);
 *  - birth day is Day 0;
 *  - a photo before the birthday is an explicit error, never a negative age.
 */

import { isValidDateInput, daysInMonth } from '@/utils/exifDate'

export interface BabyAge {
  years: number
  months: number
  days: number
  /** Whole days between the two calendar dates; birth day is 0. */
  totalDays: number
}

export type BabyAgeError =
  | 'invalid_birth_date'
  | 'missing_photo_date'
  | 'invalid_photo_date'
  | 'photo_before_birth'

export type BabyAgeResult = { ok: true; age: BabyAge } | { ok: false; reason: BabyAgeError }

interface CalendarParts {
  year: number
  month: number
  day: number
}

function parse(date: string | undefined): CalendarParts | null {
  if (!date || !isValidDateInput(date)) return null
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function key(parts: CalendarParts): number {
  return parts.year * 10000 + parts.month * 100 + parts.day
}

function clampDay(year: number, month: number, day: number): number {
  return Math.min(day, daysInMonth(year, month))
}

export function addYearsClamped(date: string, years: number): string | null {
  const parts = parse(date)
  if (!parts) return null
  const year = parts.year + years
  const day = clampDay(year, parts.month, parts.day)
  return `${String(year).padStart(4, '0')}-${pad(parts.month)}-${pad(day)}`
}

export function addMonthsClamped(date: string, months: number): string | null {
  const parts = parse(date)
  if (!parts) return null
  const index = parts.year * 12 + (parts.month - 1) + months
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  const day = clampDay(year, month, parts.day)
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`
}

function totalDaysBetween(from: string, to: string): number {
  const a = parse(from)
  const b = parse(to)
  if (!a || !b) return 0
  const start = Date.UTC(a.year, a.month - 1, a.day)
  const end = Date.UTC(b.year, b.month - 1, b.day)
  return Math.round((end - start) / 86400000)
}

export function computeBabyAge(
  birthDate: string | undefined,
  photoDate: string | undefined,
): BabyAgeResult {
  if (!birthDate || !isValidDateInput(birthDate)) return { ok: false, reason: 'invalid_birth_date' }
  if (!photoDate) return { ok: false, reason: 'missing_photo_date' }
  if (!isValidDateInput(photoDate)) return { ok: false, reason: 'invalid_photo_date' }

  if (key(parse(photoDate) as CalendarParts) < key(parse(birthDate) as CalendarParts)) {
    return { ok: false, reason: 'photo_before_birth' }
  }

  let years = Number(photoDate.slice(0, 4)) - Number(birthDate.slice(0, 4))
  if (years > 0 && key(parse(addYearsClamped(birthDate, years) as string) as CalendarParts) > key(parse(photoDate) as CalendarParts)) {
    years -= 1
  }
  if (years < 0) years = 0

  const afterYears = years === 0 ? birthDate : (addYearsClamped(birthDate, years) as string)
  let months = 0
  while (months < 11) {
    const next = addMonthsClamped(afterYears, months + 1) as string
    if (key(parse(next) as CalendarParts) > key(parse(photoDate) as CalendarParts)) break
    months += 1
  }
  const afterMonths = months === 0 ? afterYears : (addMonthsClamped(afterYears, months) as string)
  const days = totalDaysBetween(afterMonths, photoDate)

  return {
    ok: true,
    age: { years, months, days, totalDays: totalDaysBetween(birthDate, photoDate) },
  }
}

function plural(value: number, unit: string): string {
  return `${value} ${unit}${value === 1 ? '' : 's'}`
}

/** "2 Years, 4 Months, 3 Days" or "2Y 4M 3D". Birth day is "Day 0". */
export function formatBabyAge(
  age: BabyAge,
  style: 'long' | 'short' = 'long',
  lang: 'en' | 'zh-CN' = 'en',
): string {
  if (age.years === 0 && age.months === 0 && age.days === 0) {
    return lang === 'zh-CN' ? '第0天' : 'Day 0'
  }

  if (lang === 'zh-CN') {
    const parts: string[] = []
    if (age.years) parts.push(`${age.years}岁`)
    if (age.months) parts.push(style === 'short' ? `${age.months}月` : `${age.months}个月`)
    if (age.days) parts.push(`${age.days}天`)
    return parts.join('')
  }

  if (style === 'short') {
    const parts: string[] = []
    if (age.years) parts.push(`${age.years}Y`)
    if (age.months) parts.push(`${age.months}M`)
    if (age.days) parts.push(`${age.days}D`)
    return parts.join(' ')
  }

  const parts: string[] = []
  if (age.years) parts.push(plural(age.years, 'Year'))
  if (age.months) parts.push(plural(age.months, 'Month'))
  if (age.days) parts.push(plural(age.days, 'Day'))
  return parts.join(', ')
}
