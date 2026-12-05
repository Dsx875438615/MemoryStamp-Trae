import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STAMP_SETTINGS,
  buildStampNotices,
  filterGroupsForTemplate,
  resolveStampContent,
  type StampSettings,
} from '@/features/stamp/content'
import type { StampFieldId } from '@/features/render/layout'

const settings: StampSettings = { ...DEFAULT_STAMP_SETTINGS }

describe('resolveStampContent', () => {
  it('renders the date, optional time, age, location, nickname and note in order', () => {
    const result = resolveStampContent(
      {
        effectiveDate: '2024-06-15',
        effectiveTime: '14:30:00',
        dateOrigin: 'exif',
        locationLabel: 'Kyoto, Japan',
      },
      {
        ...settings,
        showTime: true,
        showBabyAge: true,
        babyBirthDate: '2022-02-12',
        showLocation: true,
        showNickname: true,
        nickname: 'Emma',
        showNote: true,
        customNote: 'First trip',
      },
    )
    const fields: (StampFieldId | undefined)[] = result.groups.map((g) => g.field)
    expect(result.groups).toEqual([
      expect.objectContaining({ text: 'June 15, 2024 · 2:30 PM', role: 'primary' }),
      expect.objectContaining({ text: '2 Years, 4 Months, 3 Days', role: 'primary' }),
      expect.objectContaining({ text: 'Kyoto, Japan', role: 'secondary' }),
      expect.objectContaining({ text: 'Emma', role: 'secondary' }),
      expect.objectContaining({ text: 'First trip', role: 'secondary' }),
    ])
    expect(fields).toEqual(['date', 'age', 'location', 'nickname', 'note'])
    expect(result.groups[0].calendarDate).toBe('2024-06-15')
    expect(result.dateMissing).toBe(false)
    expect(result.age?.years).toBe(2)
  })

  it('does not create placeholders for empty location, nickname or note', () => {
    const result = resolveStampContent(
      {
        effectiveDate: '2024-06-15',
        dateOrigin: 'exif',
        locationLabel: '   ',
      },
      { ...settings, showLocation: true, showNickname: true, showNote: true },
    )
    expect(result.groups).toHaveLength(1)
    expect(result.groups[0].text).toBe('June 15, 2024')
    expect(result.groups[0].field).toBe('date')
  })

  it('flags a missing date instead of showing the current date', () => {
    const result = resolveStampContent(
      { dateOrigin: 'none', effectiveDate: undefined },
      { ...settings, showLocation: true },
    )
    expect(result.groups).toHaveLength(0)
    expect(result.dateMissing).toBe(true)
  })

  it('shows time alone only when the date field is off', () => {
    const withDate = resolveStampContent(
      { effectiveDate: '2024-06-15', effectiveTime: '08:05:00', dateOrigin: 'exif' },
      { ...settings, showTime: true },
    )
    expect(withDate.groups[0].text).toBe('June 15, 2024 · 8:05 AM')
    expect(withDate.groups[0].field).toBe('date')

    const timeOnly = resolveStampContent(
      { effectiveDate: '2024-06-15', effectiveTime: '08:05:00', dateOrigin: 'exif' },
      { ...settings, showDate: false, showTime: true },
    )
    expect(timeOnly.groups).toEqual([expect.objectContaining({ text: '8:05 AM', role: 'primary', field: 'time' })])
    expect(filterGroupsForTemplate(timeOnly.groups, 'retro')).toEqual([])
  })

  it('keeps the canonical capture date stable across output languages for Retro', () => {
    const source = { effectiveDate: '2024-06-15', dateOrigin: 'exif' as const }
    const english = resolveStampContent(source, { ...settings, outputLang: 'en' })
    const chinese = resolveStampContent(source, { ...settings, outputLang: 'zh-CN' })
    expect(english.groups[0].text).toBe('June 15, 2024')
    expect(chinese.groups[0].text).toBe('2024年6月15日')
    expect(english.groups[0].calendarDate).toBe('2024-06-15')
    expect(chinese.groups[0].calendarDate).toBe('2024-06-15')
  })

  it('never renders an age before the birthday', () => {
    const result = resolveStampContent(
      { effectiveDate: '2024-06-14', dateOrigin: 'exif' },
      { ...settings, showBabyAge: true, babyBirthDate: '2024-06-15' },
    )
    // The date itself is still valid and stays visible; only the age is omitted.
    expect(result.groups).toEqual([
      expect.objectContaining({ text: 'June 14, 2024', role: 'primary', field: 'date' }),
    ])
    expect(result.ageError).toBe('photo_before_birth')
  })

  it('shows coordinates only when explicitly enabled', () => {
    const gps = { latitude: 35.0116, longitude: 135.7681 }
    const hidden = resolveStampContent(
      { effectiveDate: '2024-06-15', dateOrigin: 'exif', gps },
      settings,
    )
    expect(hidden.groups).toHaveLength(1)

    const shown = resolveStampContent(
      { effectiveDate: '2024-06-15', dateOrigin: 'exif', gps },
      { ...settings, showCoordinates: true },
    )
    expect(shown.groups[1]).toEqual(
      expect.objectContaining({
        text: '35.01160° N, 135.76810° E',
        role: 'secondary',
        field: 'coordinates',
      }),
    )
  })
})

describe('filterGroupsForTemplate (CR-005 修复 D3)', () => {
  const sample = [
    { text: 'June 15, 2024 · 2:30 PM', role: 'primary' as const, field: 'date' as const },
    { text: '2 Years, 4 Months, 3 Days', role: 'primary' as const, field: 'age' as const },
    { text: 'Kyoto, Japan', role: 'secondary' as const, field: 'location' as const },
  ]

  it('retro 只保留 date 字段，其他字段一律被过滤', () => {
    expect(filterGroupsForTemplate(sample, 'retro').map((g) => g.field)).toEqual(['date'])
  })

  it('外框模板保留全部字段', () => {
    expect(filterGroupsForTemplate(sample, 'signature').map((g) => g.field)).toEqual(['date', 'age', 'location'])
    expect(filterGroupsForTemplate(sample, 'postcard').map((g) => g.field)).toEqual(['date', 'age', 'location'])
    expect(filterGroupsForTemplate(sample, 'milestone').map((g) => g.field)).toEqual(['date', 'age', 'location'])
  })

  it('retro 在没有 date 时返回空数组（contentEmpty）', () => {
    const noDate = [sample[1], sample[2]]
    expect(filterGroupsForTemplate(noDate, 'retro')).toEqual([])
  })
})

describe('buildStampNotices', () => {
  const base = {
    metadataStatus: 'missing' as const,
    hasExifTime: false,
    showDate: true,
    showTime: false,
    showLocation: false,
    showBabyAge: false,
  }

  it('says clearly that file modified time is not used', () => {
    const notices = buildStampNotices(base)
    const text = notices.map((notice) => notice.message).join(' ')
    expect(text).toContain('modified date is never used as a capture date')
    expect(text).toContain('no capture date')
  })

  it('does not claim a missing date when the user entered one', () => {
    const notices = buildStampNotices({
      ...base,
      manualDate: '2024-06-15',
    })
    expect(notices.filter((notice) => notice.code === 'manual_date')).toHaveLength(1)
    expect(notices.some((notice) => notice.code === 'missing_date')).toBe(false)
  })

  it('explains the date-only EXIF limitation', () => {
    const notices = buildStampNotices({
      ...base,
      metadataStatus: 'valid',
      hasExifTime: false,
      showDate: true,
    })
    expect(notices.some((notice) => notice.code === 'date_only')).toBe(true)
  })

  it('reports an invalid raw value without guessing', () => {
    const notices = buildStampNotices({
      ...base,
      metadataStatus: 'invalid',
      rawDateTimeOriginal: '0000:00:00 00:00:00',
    })
    const text = notices.map((notice) => notice.message).join(' ')
    expect(text).toContain('could not be read')
    expect(text).toContain('Nothing was guessed')
  })

  it('explains age failures', () => {
    const before = buildStampNotices({
      ...base,
      metadataStatus: 'valid',
      effectiveDate: '2024-06-14',
      showBabyAge: true,
      babyBirthDate: '2024-06-15',
    })
    expect(before.some((notice) => notice.code === 'age_before_birth')).toBe(true)

    const noBirthday = buildStampNotices({
      ...base,
      metadataStatus: 'valid',
      effectiveDate: '2024-06-15',
      showBabyAge: true,
    })
    expect(noBirthday.some((notice) => notice.code === 'age_needs_birthday')).toBe(true)
  })
})
