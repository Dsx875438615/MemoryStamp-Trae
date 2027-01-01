import { useTranslation } from 'react-i18next'
import { useCallback } from 'react'
import i18n, { applyHtmlLang, persistLang, type SupportedLang } from '@/i18n/i18n'

const BASE = import.meta.env.BASE_URL

function Logo() {
  return (
    <a href={BASE} className="group flex items-center gap-2.5" aria-label="MemoryStamp home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink font-serif text-lg text-cream shadow-sm transition group-hover:bg-[#353026]">
        M
      </span>
      <span className="font-serif text-[21px] tracking-tight text-ink">MemoryStamp</span>
    </a>
  )
}

function LangSwitch() {
  const { t, i18n: instance } = useTranslation()

  const current = instance.language as SupportedLang
  const toggle = useCallback(() => {
    const next: SupportedLang = current === 'en' ? 'zh-CN' : 'en'
    void i18n.changeLanguage(next)
    persistLang(next)
    applyHtmlLang(next)
    // Strip conflicting ?lang= from the URL so a stale param doesn't override the user's choice on next reload.
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.has('lang')) {
        url.searchParams.delete('lang')
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
      }
    } catch {
      // ignore URL errors
    }
  }, [current])

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t('header.languageLabel')}
      title={t('header.languageLabel')}
      className="flex items-center gap-1 rounded-full border border-line/80 bg-white/70 px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-white sm:px-3 sm:text-sm"
    >
      <span className="uppercase tracking-wide">
        {current === 'en' ? 'EN' : '中'}
      </span>
      <span className="hidden text-muted sm:inline">/ {current === 'en' ? '中' : 'EN'}</span>
    </button>
  )
}

export default function SiteHeader() {
  const { t } = useTranslation()

  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1 sm:gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm text-muted sm:gap-2">
          <a
            href={`${BASE}how-it-works/`}
            className="rounded-full px-1.5 py-2 transition hover:bg-white/70 hover:text-ink sm:px-3"
          >
            {t('header.howItWorks')}
          </a>
          <a
            href={`${BASE}privacy/`}
            className="rounded-full px-1.5 py-2 transition hover:bg-white/70 hover:text-ink sm:px-3"
          >
            {t('header.privacy')}
          </a>
          <LangSwitch />
        </nav>
      </div>
    </header>
  )
}
