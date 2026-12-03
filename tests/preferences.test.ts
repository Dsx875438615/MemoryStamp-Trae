import { describe, expect, it } from 'vitest'
import {
  PREFERENCES_KEY,
  loadPreferences,
  normalizePreferences,
  savePreferences,
} from '@/features/settings/preferences'
import { DEFAULT_STAMP_SETTINGS } from '@/features/stamp/content'
import { normalizeTemplateId } from '@/features/render/templates'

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

function stripColors(prefs: ReturnType<typeof normalizePreferences>) {
  const { templateColors: _c, ...rest } = prefs
  return rest
}

describe('preferences', () => {
  it('returns defaults when nothing is stored', () => {
    const loaded = loadPreferences(new MemoryStorage())
    expect(stripColors(loaded)).toEqual(DEFAULT_STAMP_SETTINGS)
    expect(loaded.templateColors).toEqual({})
  })

  it('round-trips style preferences only (templateColors optional)', () => {
    const storage = new MemoryStorage()
    const settings = {
      ...DEFAULT_STAMP_SETTINGS,
      template: 'diary' as const,
      showBabyAge: true,
      babyBirthDate: '2024-06-15',
      nickname: 'Emma',
      jpegQuality: 0.8,
      locationFormat: 'city_only' as const,
    }
    savePreferences(settings, storage, {})
    const loaded = loadPreferences(storage)
    expect(stripColors(loaded)).toEqual(settings)
    const raw = storage.getItem(PREFERENCES_KEY) ?? ''
    expect(raw).not.toContain('photo')
    expect(raw).not.toContain('EXIF')
  })

  it('migrates legacy template IDs to new ones', () => {
    const storage = new MemoryStorage()
    savePreferences({ ...DEFAULT_STAMP_SETTINGS, template: normalizeTemplateId('warm-diary') }, storage)
    // Direct legacy string gets mapped by normalizeTemplateId
    storage.setItem(PREFERENCES_KEY, JSON.stringify({ ...DEFAULT_STAMP_SETTINGS, template: 'warm-diary' }))
    expect(loadPreferences(storage).template).toBe('diary')
    storage.setItem(PREFERENCES_KEY, JSON.stringify({ ...DEFAULT_STAMP_SETTINGS, template: 'minimal-white' }))
    expect(loadPreferences(storage).template).toBe('signature')
    storage.setItem(PREFERENCES_KEY, JSON.stringify({ ...DEFAULT_STAMP_SETTINGS, template: 'dark-film' }))
    expect(loadPreferences(storage).template).toBe('cinema')
  })

  it('isolates per-template color overrides', () => {
    const storage = new MemoryStorage()
    const colors = { signature: '#E3E4E6', retro: '#333333' }
    savePreferences({ ...DEFAULT_STAMP_SETTINGS, template: 'diary' }, storage, colors)
    const loaded = loadPreferences(storage)
    expect(loaded.templateColors).toEqual({ signature: '#E3E4E6', retro: '#333333' })
  })

  it('sanitizes invalid color overrides', () => {
    const normalized = normalizePreferences({
      templateColors: { signature: '#BAD', retro: 123, diary: '#FFFFFF', unknown: '#111111' },
    })
    // #BAD invalid hex, 123 non-string, unknown template id dropped
    expect(normalized.templateColors).toEqual({ diary: '#FFFFFF' })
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
    const loaded = loadPreferences(storage)
    expect(stripColors(loaded)).toEqual(DEFAULT_STAMP_SETTINGS)
  })
})
