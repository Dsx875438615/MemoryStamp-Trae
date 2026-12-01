import { describe, expect, it } from 'vitest'
import { formatDisplayDate, formatDisplayTime } from '@/features/date/displayDate'

describe('formatDisplayDate', () => {
  it('formats a calendar date in English without timezone conversion', () => {
    expect(formatDisplayDate('2024-06-15')).toBe('June 15, 2024')
    expect(formatDisplayDate('2024-06-15', 'day-month-year')).toBe('15 June 2024')
    expect(formatDisplayDate('2024-06-15', 'iso')).toBe('2024-06-15')
    expect(formatDisplayDate('2024-06-15', 'month-short')).toBe('Jun 15, 2024')
  })

  it('returns the input unchanged when it is not YYYY-MM-DD', () => {
    expect(formatDisplayDate('2024:06:15')).toBe('2024:06:15')
  })

  it('formats 12h and 24h times', () => {
    expect(formatDisplayTime('14:30:00', '12h')).toBe('2:30 PM')
    expect(formatDisplayTime('00:05:00', '12h')).toBe('12:05 AM')
    expect(formatDisplayTime('12:00:00', '12h')).toBe('12:00 PM')
    expect(formatDisplayTime('14:30:00', '24h')).toBe('14:30')
  })

  it('formats dates and times in Chinese when the output language is zh-CN', () => {
    expect(formatDisplayDate('2024-06-15', 'month-d-year', 'zh-CN')).toBe('2024年6月15日')
    expect(formatDisplayDate('2024-06-15', 'day-month-year', 'zh-CN')).toBe('2024年6月15日')
    expect(formatDisplayDate('2024-06-15', 'month-short', 'zh-CN')).toBe('2024年6月15日')
    expect(formatDisplayDate('2024-06-15', 'iso', 'zh-CN')).toBe('2024-06-15')
    expect(formatDisplayTime('14:30:00', '12h', 'zh-CN')).toBe('下午2:30')
    expect(formatDisplayTime('00:05:00', '12h', 'zh-CN')).toBe('上午12:05')
    expect(formatDisplayTime('14:30:00', '24h', 'zh-CN')).toBe('14:30')
  })

  it('keeps the default output language English', () => {
    expect(formatDisplayDate('2024-06-15')).toBe('June 15, 2024')
    expect(formatDisplayTime('09:32:00')).toBe('9:32 AM')
  })
})
