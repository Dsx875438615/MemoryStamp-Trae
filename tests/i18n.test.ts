import { describe, expect, it } from 'vitest'
import en from '../src/i18n/locales/en.json'
import zh from '../src/i18n/locales/zh.json'
import i18n from '../src/i18n/i18n'

type Dict = Record<string, unknown>

function flatten(input: Dict, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(input)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out.set(path, value)
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [child, text] of flatten(value as Dict, path)) out.set(child, text)
    } else {
      out.set(path, String(value))
    }
  }
  return out
}

const enFlat = flatten(en as Dict)
const zhFlat = flatten(zh as Dict)
const interp = (value: string) => [...value.matchAll(/\{\{\s*([\w.]+)[^}]*\}\}/g)].map((m) => m[1]).sort()

describe('CR-002 bilingual dictionaries (I18N-019)', () => {
  it('has the same key set in en and zh', () => {
    const missing = [...enFlat.keys()].filter((key) => !zhFlat.has(key))
    const extra = [...zhFlat.keys()].filter((key) => !enFlat.has(key))
    expect({ missing, extra }).toEqual({ missing: [], extra: [] })
    expect(enFlat.size).toBeGreaterThan(100)
  })

  it('has no empty or placeholder values', () => {
    for (const [lang, dict] of [['en', enFlat], ['zh-CN', zhFlat]] as const) {
      const invalid = [...dict.entries()].filter(([, value]) => !value.trim() || /^[a-z]+\.[a-zA-Z.]+$/.test(value))
      expect(invalid.map(([key]) => `${lang}:${key}`)).toEqual([])
    }
  })

  it('keeps interpolation variables consistent across languages', () => {
    const mismatches: string[] = []
    for (const [key, value] of enFlat) {
      const zhValue = zhFlat.get(key)
      if (zhValue === undefined) continue
      if (JSON.stringify(interp(value)) !== JSON.stringify(interp(zhValue))) mismatches.push(key)
    }
    expect(mismatches).toEqual([])
  })

  it('resolves plural forms and does not expose raw keys (I18N-024)', () => {
    expect(i18n.t('export.geoAvailable', { count: 1, lng: 'en' })).toContain('1 photo has GPS')
    expect(i18n.t('export.geoAvailable', { count: 2, lng: 'en' })).toContain('2 photos have GPS')
    expect(i18n.t('export.geoAvailable', { count: 2, lng: 'zh-CN' })).toContain('2 张照片有 GPS')
    expect(i18n.t('hero.subhead', { lng: 'zh-CN' })).not.toContain('hero.subhead')
  })
})
