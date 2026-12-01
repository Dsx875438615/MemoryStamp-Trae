import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import zh from './locales/zh.json'

export const SUPPORTED_LANGS = ['en', 'zh-CN'] as const
export type SupportedLang = (typeof SUPPORTED_LANGS)[number]

const STORAGE_KEY = 'memorystamp.ui-lang'

/** Return a valid language code from various sources. Never falls back to browser. */
export function resolveInitialLang(): SupportedLang {
  // 1. URL ?lang= parameter (highest priority)
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href)
    const urlLang = url.searchParams.get('lang')
    if (urlLang && (SUPPORTED_LANGS as readonly string[]).includes(urlLang)) {
      return urlLang as SupportedLang
    }
    // 2. localStorage (user's saved preference)
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved && (SUPPORTED_LANGS as readonly string[]).includes(saved)) {
        return saved as SupportedLang
      }
    } catch {
      // storage unavailable — fall through to default
    }
  }
  // 3. Hard default: English. Never follow navigator.languages.
  return 'en'
}

export function persistLang(lang: SupportedLang): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // storage unavailable — silently ignore
  }
}

export function applyHtmlLang(lang: SupportedLang): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang
  }
}

const initialLang = resolveInitialLang()

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    'zh-CN': { translation: zh },
  },
  lng: initialLang,
  fallbackLng: 'en',
  supportedLngs: [...SUPPORTED_LANGS],
  // Do NOT use LanguageDetector — we control detection manually above to force en default.
  interpolation: {
    escapeValue: false, // React escapes by default
  },
  returnEmptyString: false, // on missing key, show key path rather than empty
})

applyHtmlLang(initialLang)
persistLang(initialLang)

export default i18n
