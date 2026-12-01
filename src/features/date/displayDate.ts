/**
 * Human-readable, timezone-free formatting for calendar dates and times.
 * These strings are display-only; EXIF values always stay in wire format.
 */

export type DateFormatId = 'month-d-year' | 'day-month-year' | 'iso' | 'month-short'
export type TimeFormatId = '12h' | '24h'
/** Language of the words printed on the photo. Independent from the UI language. */
export type OutputLang = 'en' | 'zh-CN'

export const OUTPUT_LANGS: OutputLang[] = ['en', 'zh-CN']

export const DATE_FORMAT_LABELS: Record<DateFormatId, string> = {
  'month-d-year': 'June 15, 2024',
  'day-month-year': '15 June 2024',
  iso: '2024-06-15',
  'month-short': 'Jun 15, 2024',
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatDisplayDate(
  date: string,
  format: DateFormatId = 'month-d-year',
  lang: OutputLang = 'en',
): string {
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return date
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return date

  if (lang === 'zh-CN') {
    // ISO stays machine-readable; every human format collapses to the natural
    // Chinese order (year, month, day) instead of translating word order.
    if (format === 'iso') return `${match[1]}-${match[2]}-${match[3]}`
    return `${year}年${month}月${day}日`
  }

  switch (format) {
    case 'day-month-year':
      return `${day} ${MONTHS[month - 1]} ${year}`
    case 'iso':
      return `${match[1]}-${match[2]}-${match[3]}`
    case 'month-short':
      return `${MONTHS_SHORT[month - 1]} ${day}, ${year}`
    default:
      return `${MONTHS[month - 1]} ${day}, ${year}`
  }
}

export function formatDisplayTime(
  time: string | undefined,
  format: TimeFormatId = '12h',
  lang: OutputLang = 'en',
): string {
  if (!time) return ''
  const match = time.match(/^(\d{2}):(\d{2})/)
  if (!match) return time
  const hour = Number(match[1])
  const minute = match[2]
  if (format === '24h') return `${match[1]}:${minute}`
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  if (lang === 'zh-CN') {
    const period = hour < 12 ? '上午' : '下午'
    return `${period}${hour12}:${minute}`
  }
  return `${hour12}:${minute} ${suffix}`
}
