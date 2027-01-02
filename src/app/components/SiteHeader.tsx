import { useTranslation } from 'react-i18next'
import { useCallback } from 'react'
import i18n, { applyHtmlLang, persistLang, type SupportedLang } from '@/i18n/i18n'

const BASE = import.meta.env.BASE_URL

function Logo() {
  const { t } = useTranslation()
  return (
    <a href={BASE} className="group flex items-center gap-2.5" aria-label={t('notFound.home')}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink font-serif text-lg text-cream shadow-sm transition group-hover:bg-[#353026]">
        M
      </span>
      <span className="font-serif text-[19px] sm:text-[21px] tracking-tight text-ink">MemoryStamp</span>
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
      className="flex min-h-10 items-center gap-1 rounded-full border border-line/80 bg-white/70 px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-white sm:px-3 sm:text-sm"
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
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-4 py-2 sm:flex sm:h-16 sm:justify-between sm:gap-4 sm:px-6 sm:py-0">
        <Logo />
        <nav className="order-3 col-span-2 flex flex-wrap items-center gap-1 text-sm text-muted sm:order-none sm:ml-auto sm:gap-2">
          <a
            href={`${BASE}how-it-works/`}
            className="rounded-full px-2 py-2 transition hover:bg-white/70 hover:text-ink sm:px-3"
          >
            {t('header.howItWorks')}
          </a>
          <a
            href={`${BASE}privacy/`}
            className="rounded-full px-2 py-2 transition hover:bg-white/70 hover:text-ink sm:px-3"
          >
            {t('header.privacy')}
          </a>
        </nav>
        <LangSwitch />
      </div>
    </header>
  )
}
