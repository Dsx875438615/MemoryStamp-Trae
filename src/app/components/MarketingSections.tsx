import { useTranslation } from 'react-i18next'

interface MarketingProps {
  onChoose: () => void
}

export function HowStrip() {
  const { t } = useTranslation()

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="how-heading">
      <div className="rounded-[32px] border border-line/70 bg-white/55 px-5 py-10 sm:px-10 sm:py-12">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{t('howStrip.eyebrow')}</p>
          <h2 id="how-heading" className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
            {t('howStrip.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted">{t('howStrip.sub')}</p>
        </div>
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {['01', '02', '03'].map((number, index) => (
            <div key={number} className="rounded-2xl border border-line/70 bg-cream p-5">
              <span className="font-serif text-2xl text-accent/70">{number}</span>
              <h3 className="mt-2 font-serif text-lg text-ink">
                {t(`howStrip.step${index + 1}Title`)}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {t(`howStrip.step${index + 1}Body`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PrivacyBand() {
  const { t } = useTranslation()

  const items: Array<[string, string]> = [
    [t('privacyBand.noUploadsTitle'), t('privacyBand.noUploadsBody')],
    [t('privacyBand.noAccountTitle'), t('privacyBand.noAccountBody')],
    [t('privacyBand.noTrackingTitle'), t('privacyBand.noTrackingBody')],
    [t('privacyBand.cleanExportsTitle'), t('privacyBand.cleanExportsBody')],
  ]

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="grid gap-8 rounded-[32px] bg-ink px-6 py-10 text-cream sm:px-10 sm:py-12 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d7b8a3]">
            {t('privacyBand.eyebrow')}
          </p>
          <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
            {t('privacyBand.title')}
          </h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-cream/70">{t('privacyBand.sub')}</p>
          <a
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cream underline decoration-cream/30 underline-offset-4 hover:decoration-cream"
            href={`${import.meta.env.BASE_URL}privacy/`}
          >
            {t('privacyBand.readPromise')}
            <span aria-hidden>→</span>
          </a>
        </div>
        <ul className="space-y-3 text-sm">
          {items.map(([title, body]) => (
            <li key={title} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <span className="mt-0.5 text-[#d7b8a3]">✓</span>
              <span>
                <span className="font-medium text-cream">{title}</span>
                <span className="block text-cream/60">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function ClosingCall({ onChoose }: MarketingProps) {
  const { t } = useTranslation()

  return (
    <section className="mx-auto max-w-3xl px-4 text-center sm:px-6">
      <p className="font-serif text-2xl leading-snug text-ink sm:text-3xl">{t('closingCall.title')}</p>
      <p className="mt-2 text-sm text-muted">{t('closingCall.sub')}</p>
      <button
        type="button"
        className="btn-accent mt-5 px-7 py-3.5 text-base"
        data-testid="choose-photos-bottom"
        onClick={onChoose}
      >
        {t('closingCall.choose')}
      </button>
      <p className="mt-3 text-xs text-muted">{t('closingCall.foot')}</p>
    </section>
  )
}
