/**
 * EXIF date handling.
 *
 * Hard rule (spec §7.1 / §7.2): the local wall-clock value stored in
 * DateTimeOriginal must be preserved exactly as written by the camera.
 * We therefore never feed it through `new Date(string)`, which would
 * reinterpret it in the device timezone.
 */

export type DateParseReason =
  | 'empty'
  | 'unsupported_format'
  | 'invalid_date'
  | 'invalid_time'

export interface ParsedExifDate {
  ok: boolean
  raw: string
  /** Calendar date, YYYY-MM-DD. Present only when ok === true. */
  date?: string
  /** 24h clock, HH:MM:SS. Present only when a valid time was supplied. */
  time?: string
  hasTime: boolean
  reason?: DateParseReason
  /** Non-fatal note, e.g. an invalid time was ignored while the date is usable. */
  warning?: 'invalid_time_ignored'
}

const MONTHS_ZH = [
  '1月',
  '2月',
  '3月',
  '4月',
  '5月',
  '6月',
  '7月',
  '8月',
  '9月',
  '10月',
  '11月',
  '12月',
]

export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 0
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    return leap ? 29 : 28
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false
  if (year < 1 || year > 9999) return false
  if (month < 1 || month > 12) return false
  if (day < 1) return false
  return day <= daysInMonth(year, month)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function isBlankDate(year: number, month: number, day: number): boolean {
  // Cameras commonly write "0000:00:00 00:00:00" when the clock was never set.
  return year === 0 && month === 0 && day === 0
}

/**
 * Parse a DateTimeOriginal-style value without any timezone conversion.
 * Accepted: "YYYY:MM:DD HH:MM:SS", "YYYY-MM-DD HH:MM:SS", and date-only forms.
 */
export function parseExifDate(input: string | undefined | null): ParsedExifDate {
  const raw = (input ?? '').trim()
  if (!raw) return { ok: false, raw, hasTime: false, reason: 'empty' }

  // Trailing NULs / spaces are seen in some maker notes.
  const cleaned = raw.replace(/\0+$/g, '').trim()

  const match = cleaned.match(
    /^(\d{4})[:/-](\d{2})[:/-](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?(?:\.\d+)?$/,
  )
  if (!match) {
    return { ok: false, raw, hasTime: false, reason: 'unsupported_format' }
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (isBlankDate(year, month, day) || !isValidCalendarDate(year, month, day)) {
    return { ok: false, raw, hasTime: false, reason: 'invalid_date' }
  }

  const date = `${year}-${pad2(month)}-${pad2(day)}`

  if (match[4] === undefined) {
    return { ok: true, raw, date, hasTime: false }
  }

  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = match[6] === undefined ? 0 : Number(match[6])
  if (hour > 23 || minute > 59 || second > 59) {
    return { ok: true, raw, date, hasTime: false, warning: 'invalid_time_ignored' }
  }

  return {
    ok: true,
    raw,
    date,
    time: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    hasTime: true,
  }
}

/** Build the EXIF wire format. Only call this with a validated date + real time. */
export function buildExifDateTime(date: string, time: string | undefined): string | null {
  const dateMatch = date.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!dateMatch) return null
  const year = Number(dateMatch[1])
  const month = Number(dateMatch[2])
  const day = Number(dateMatch[3])
  if (!isValidCalendarDate(year, month, day)) return null
  if (!time) return null
  const timeMatch = time.trim().match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/)
  if (!timeMatch) return null
  const hour = Number(timeMatch[1])
  const minute = Number(timeMatch[2])
  const second = timeMatch[3] === undefined ? 0 : Number(timeMatch[3])
  if (hour > 23 || minute > 59 || second > 59) return null
  return `${String(year).padStart(4, '0')}:${pad2(month)}:${pad2(day)} ${pad2(hour)}:${pad2(minute)}:${pad2(second)}`
}

/** "2024年6月15日" —— 纯字符串格式化，不涉及时区。 */
export function formatDateZh(date: string): string {
  const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return date
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12) return date
  return `${m[1]}年${MONTHS_ZH[month - 1]}${day}日`
}

/** "14:30" —— 秒仍保留在 EXIF 中，显示时通常只保留到分钟。 */
export function formatTime(time: string | undefined): string {
  if (!time) return ''
  const m = time.match(/^(\d{2}):(\d{2})/)
  if (!m) return time
  return `${m[1]}:${m[2]}`
}

/** Compare two YYYY-MM-DD calendar strings; returns null when either is invalid. */
export function compareCalendarDates(a: string, b: string): number | null {
  const parse = (s: string) => {
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!m) return null
    const y = Number(m[1])
    const mo = Number(m[2])
    const d = Number(m[3])
    if (!isValidCalendarDate(y, mo, d)) return null
    return y * 10000 + mo * 100 + d
  }
  const av = parse(a)
  const bv = parse(b)
  if (av === null || bv === null) return null
  return av - bv
}

export function isValidDateInput(value: string | undefined): value is string {
  if (!value) return false
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return false
  return isValidCalendarDate(Number(m[1]), Number(m[2]), Number(m[3]))
}

export function localToday(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-')
}
