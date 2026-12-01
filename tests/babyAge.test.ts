import { describe, expect, it } from 'vitest'
import {
  addMonthsClamped,
  addYearsClamped,
  computeBabyAge,
  formatBabyAge,
} from '@/features/babyAge/babyAge'

describe('computeBabyAge (spec §9 table)', () => {
  const cases: Array<[string, string, [number, number, number], number]> = [
    // birthday, photo date, [years, months, days], total days
    ['2024-06-15', '2024-06-15', [0, 0, 0], 0],
    ['2024-06-15', '2024-07-15', [0, 1, 0], 30],
    ['2024-01-31', '2024-02-29', [0, 1, 0], 29],
    ['2024-02-29', '2025-02-28', [1, 0, 0], 365],
    ['2024-06-15', '2026-10-18', [2, 4, 3], 855],
  ]

  for (const [birth, photo, expected, totalDays] of cases) {
    it(`${birth} on ${photo} -> ${expected.join('y ')}`, () => {
      const result = computeBabyAge(birth, photo)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect([result.age.years, result.age.months, result.age.days]).toEqual(expected)
        expect(result.age.totalDays).toBe(totalDays)
      }
    })
  }

  it('rejects a photo dated before the birthday instead of producing a negative age', () => {
    const result = computeBabyAge('2024-06-15', '2024-06-14')
    expect(result).toEqual({ ok: false, reason: 'photo_before_birth' })
  })

  it('rejects invalid or missing dates', () => {
    expect(computeBabyAge(undefined, '2024-06-15')).toEqual({
      ok: false,
      reason: 'invalid_birth_date',
    })
    expect(computeBabyAge('2024-02-30', '2024-06-15')).toEqual({
      ok: false,
      reason: 'invalid_birth_date',
    })
    expect(computeBabyAge('2024-06-15', undefined)).toEqual({
      ok: false,
      reason: 'missing_photo_date',
    })
  })

  it('clamps month-end anniversaries', () => {
    expect(addMonthsClamped('2024-01-31', 1)).toBe('2024-02-29')
    expect(addMonthsClamped('2023-01-31', 1)).toBe('2023-02-28')
    expect(addMonthsClamped('2024-03-31', 1)).toBe('2024-04-30')
    expect(addYearsClamped('2024-02-29', 1)).toBe('2025-02-28')
    expect(addYearsClamped('2024-02-29', 4)).toBe('2028-02-29')
  })
})

describe('formatBabyAge', () => {
  const age = { years: 2, months: 4, days: 3, totalDays: 855 }

  it('formats the long and compact forms', () => {
    expect(formatBabyAge(age, 'long')).toBe('2 Years, 4 Months, 3 Days')
    expect(formatBabyAge(age, 'short')).toBe('2Y 4M 3D')
  })

  it('uses singular units and omit zero units', () => {
    expect(formatBabyAge({ years: 1, months: 0, days: 1, totalDays: 366 })).toBe('1 Year, 1 Day')
    expect(formatBabyAge({ years: 0, months: 1, days: 0, totalDays: 30 })).toBe('1 Month')
  })

  it('shows Day 0 on the birthday', () => {
    expect(formatBabyAge({ years: 0, months: 0, days: 0, totalDays: 0 })).toBe('Day 0')
    expect(formatBabyAge({ years: 0, months: 0, days: 0, totalDays: 0 }, 'short')).toBe('Day 0')
  })

  it('formats Chinese output without changing the age math', () => {
    expect(formatBabyAge(age, 'long', 'zh-CN')).toBe('2岁4个月3天')
    expect(formatBabyAge(age, 'short', 'zh-CN')).toBe('2岁4月3天')
    expect(formatBabyAge({ years: 1, months: 0, days: 1, totalDays: 366 }, 'long', 'zh-CN')).toBe('1岁1天')
    expect(formatBabyAge({ years: 0, months: 0, days: 0, totalDays: 0 }, 'long', 'zh-CN')).toBe('第0天')
  })
})
