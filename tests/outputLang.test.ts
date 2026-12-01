import { describe, expect, it } from 'vitest'
import { DEFAULT_STAMP_SETTINGS, resolveStampContent, type StampSource } from '@/features/stamp/content'
import { normalizePreferences } from '@/features/settings/preferences'

const SOURCE: StampSource = {
  effectiveDate: '2024-06-15',
  effectiveTime: '17:20:00',
  dateOrigin: 'exif',
  locationLabel: 'Monterey, United States',
}

/**
 * I18N-011 was the only open CR-002 acceptance item. CR-004 requires the
 * "English UI + Chinese output" combination (UX-015), so the output language
 * is implemented before any UI work starts.
 */
describe('I18N-011 output language', () => {
  it('defaults to English output', () => {
    expect(DEFAULT_STAMP_SETTINGS.outputLang).toBe('en')
    const result = resolveStampContent(SOURCE, {
      ...DEFAULT_STAMP_SETTINGS,
      showTime: true,
      showLocation: true,
    })
    expect(result.groups.map((group) => group.text)).toEqual([
      'June 15, 2024 · 5:20 PM',
      'Monterey, United States',
    ])
  })

  it('prints Chinese date, time and age while leaving place names untouched', () => {
    const result = resolveStampContent(SOURCE, {
      ...DEFAULT_STAMP_SETTINGS,
      outputLang: 'zh-CN',
      showTime: true,
      showLocation: true,
      showBabyAge: true,
      babyBirthDate: '2022-06-15',
    })
    expect(result.groups.map((group) => group.text)).toEqual([
      '2024年6月15日 · 下午5:20',
      '2岁',
      'Monterey, United States',
    ])
  })

  it('never translates manual text or automatic place names', () => {
    const result = resolveStampContent(SOURCE, {
      ...DEFAULT_STAMP_SETTINGS,
      outputLang: 'zh-CN',
      showLocation: true,
      showNickname: true,
      nickname: 'Emma',
      showNote: true,
      customNote: '我们的旅行',
    })
    const texts = result.groups.map((group) => group.text)
    expect(texts).toContain('Monterey, United States')
    expect(texts).toContain('Emma')
    expect(texts).toContain('我们的旅行')
  })

  it('keeps the output language independent from the UI language', () => {
    // The UI language lives in i18next/localStorage, never in StampSettings.
    expect('uiLang' in DEFAULT_STAMP_SETTINGS).toBe(false)
    expect('lang' in DEFAULT_STAMP_SETTINGS).toBe(false)
    expect(normalizePreferences({ outputLang: 'zh-CN' }).outputLang).toBe('zh-CN')
    expect(normalizePreferences({ outputLang: 'fr' }).outputLang).toBe('en')
    expect(normalizePreferences({}).outputLang).toBe('en')
  })
})
