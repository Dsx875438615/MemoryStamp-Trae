import { useTranslation } from 'react-i18next'

const BASE = import.meta.env.BASE_URL

export default function SiteFooter() {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <footer className="mt-20 border-t border-line/70 bg-[#f3eee5]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink font-serif text-sm text-cream">
              M
            </span>
            <span className="font-serif text-lg text-ink">MemoryStamp</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{t('footer.tagline')}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t('footer.explore')}</p>
          <ul className="mt-2 text-sm text-ink/80">
            <li>
              <a className="inline-flex min-h-11 items-center transition hover:text-accent" href={BASE}>
                {t('footer.addStamp')}
              </a>
            </li>
            <li>
              <a className="inline-flex min-h-11 items-center transition hover:text-accent" href={`${BASE}how-it-works/`}>
                {t('header.howItWorks')}
              </a>
            </li>
            <li>
              <a className="inline-flex min-h-11 items-center transition hover:text-accent" href={`${BASE}privacy/`}>
                {t('header.privacy')}
              </a>
            </li>
            <li>
              <a
                className="inline-flex min-h-11 items-center transition hover:text-accent"
                href={`${BASE}credits/`}
              >
                {t('footer.dataSources')}
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t('footer.goodToKnow')}</p>
          <ul className="mt-3 space-y-2 text-sm text-ink/80">
            <li>{t('footer.goodFree')}</li>
            <li>{t('footer.goodFormats')}</li>
            <li>{t('footer.goodPrivate')}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{t('footer.copyright', { year })}</p>
          <p>{t('footer.allInBrowser')}</p>
        </div>
      </div>
    </footer>
  )
}
