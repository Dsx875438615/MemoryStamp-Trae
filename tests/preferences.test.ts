import { describe, expect, it } from 'vitest'
import {
  PREFERENCES_KEY,
  loadPreferences,
  normalizePreferences,
  savePreferences,
} from '@/features/settings/preferences'
import { DEFAULT_STAMP_SETTINGS } from '@/features/stamp/content'

class MemoryStorage implements Storage {
  private data = new Map<string, string>()
  get length() {
    return this.data.size
  }
  clear() {
    this.data.clear()
  }
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  key(index: number) {
    return Array.from(this.data.keys())[index] ?? null
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

describe('preferences', () => {
  it('returns defaults when nothing is stored', () => {
    expect(loadPreferences(new MemoryStorage())).toEqual(DEFAULT_STAMP_SETTINGS)
  })

  it('round-trips style preferences only', () => {
    const storage = new MemoryStorage()
    const settings = {
      ...DEFAULT_STAMP_SETTINGS,
      template: 'warm-diary' as const,
      showBabyAge: true,
      babyBirthDate: '2024-06-15',
      nickname: 'Emma',
      jpegQuality: 0.8,
      locationFormat: 'city_only' as const,
    }
    savePreferences(settings, storage)
    expect(loadPreferences(storage)).toEqual(settings)
    const raw = storage.getItem(PREFERENCES_KEY) ?? ''
    expect(raw).not.toContain('photo')
    expect(raw).not.toContain('EXIF')
  })

  it('normalizes the place format preference', () => {
    expect(normalizePreferences({ locationFormat: 'country_only' }).locationFormat).toBe('country_only')
    expect(normalizePreferences({ locationFormat: 'nope' }).locationFormat).toBe(
      DEFAULT_STAMP_SETTINGS.locationFormat,
    )
  })

  it('ignores malformed or out-of-range values', () => {
    const normalized = normalizePreferences({
      template: 'unknown',
      jpegQuality: 3,
      showDate: 'yes',
      dateFormat: 'nope',
    })
    expect(normalized.template).toBe(DEFAULT_STAMP_SETTINGS.template)
    expect(normalized.jpegQuality).toBe(DEFAULT_STAMP_SETTINGS.jpegQuality)
    expect(normalized.showDate).toBe(DEFAULT_STAMP_SETTINGS.showDate)
    expect(normalized.dateFormat).toBe(DEFAULT_STAMP_SETTINGS.dateFormat)
  })

  it('persists the output language preference', () => {
    const storage = new MemoryStorage()
    savePreferences({ ...DEFAULT_STAMP_SETTINGS, outputLang: 'zh-CN' }, storage)
    expect(loadPreferences(storage).outputLang).toBe('zh-CN')
    expect(normalizePreferences({ outputLang: 'fr' }).outputLang).toBe(
      DEFAULT_STAMP_SETTINGS.outputLang,
    )
  })

  it('survives corrupted JSON', () => {
    const storage = new MemoryStorage()
    storage.setItem(PREFERENCES_KEY, '{not-json')
    expect(loadPreferences(storage)).toEqual(DEFAULT_STAMP_SETTINGS)
  })
})
