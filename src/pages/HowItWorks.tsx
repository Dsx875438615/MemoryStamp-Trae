import { useTranslation } from 'react-i18next'
import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'

const BASE = import.meta.env.BASE_URL

export default function HowItWorks({ onChoose }: { onChoose: () => void }) {
  const { t } = useTranslation()

  const formatItems: Array<[string, string]> = [
    [t('howitworks.formatTitleJpg'), t('howitworks.formatBodyJpg')],
    [t('howitworks.formatTitlePng'), t('howitworks.formatBodyPng')],
    [t('howitworks.formatTitleHeic'), t('howitworks.formatBodyHeic')],
  ]

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-4xl px-4 pb-6 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{t('howitworks.eyebrow')}</p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">{t('howitworks.title')}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{t('howitworks.sub')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" onClick={onChoose} className="btn-accent px-6 py-3 text-base">{t('hero.choose')}</button>
            <a href={`${BASE}privacy/`} className="btn px-5 py-3 text-sm">{t('howitworks.readPrivacy')}</a>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
          <div className="grid gap-5 md:grid-cols-3">
            {[
              [t('howitworks.step1Title'), t('howitworks.step1Body')],
              [t('howitworks.step2Title'), t('howitworks.step2Body')],
              [t('howitworks.step3Title'), t('howitworks.step3Body')],
            ].map(([title, body]) => (
              <div key={title} className="card p-6">
                <h2 className="font-serif text-xl">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-8 sm:px-6">
          <div className="rounded-[28px] border border-line/70 bg-white/60 p-6 sm:p-9">
            <h2 className="font-serif text-2xl sm:text-3xl">{t('howitworks.whatToAddTitle')}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                [t('howitworks.addCaptureDate'), t('howitworks.addCaptureDateBody')],
                [t('howitworks.addPlace'), t('howitworks.addPlaceBody')],
                [t('howitworks.addBabyAge'), t('howitworks.addBabyAgeBody')],
                [t('howitworks.addNameNote'), t('howitworks.addNameNoteBody')],
                [t('howitworks.addTemplates'), t('howitworks.addTemplatesBody')],
                [t('howitworks.addQuality'), t('howitworks.addQualityBody')],
              ].map(([title, body]) => (
                <div key={title} className="flex gap-3">
                  <span className="mt-0.5 text-accent">✓</span>
                  <div>
                    <p className="text-sm font-semibold text-ink">{title}</p>
                    <p className="text-sm leading-relaxed text-muted">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl">{t('howitworks.formatsLimitsTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">{t('howitworks.formatsLimitsSub')}</p>
              <ul className="mt-4 space-y-2 text-sm text-ink/85">
                {[
                  t('howitworks.limit1'),
                  t('howitworks.limit2'),
                  t('howitworks.limit3'),
                  t('howitworks.limit4'),
                  t('howitworks.limit5'),
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-3">
              {formatItems.map(([title, body]) => (
                <div key={title} className="rounded-2xl border border-line/70 bg-white/70 p-4">
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <h2 className="font-serif text-2xl sm:text-3xl">{t('howitworks.honestTitle')}</h2>
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-muted">
            <p>
              <strong className="text-ink">{t('howitworks.honestDatesTitle')}</strong>{t('howitworks.honestDatesBody')}
            </p>
            <p>
              <strong className="text-ink">{t('howitworks.honestGpsTitle')}</strong>{t('howitworks.honestGpsBody')}
            </p>
            <p>
              <strong className="text-ink">{t('howitworks.honestOriginalsTitle')}</strong>{t('howitworks.honestOriginalsBody')}
            </p>
            <p>
              <strong className="text-ink">{t('howitworks.honestPhonesTitle')}</strong>{t('howitworks.honestPhonesBody')}
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <h2 className="font-serif text-2xl sm:text-3xl">{t('howitworks.questionsTitle')}</h2>
          <div className="mt-5 divide-y divide-line/70 rounded-2xl border border-line/70 bg-white/65">
            {[
              [t('howitworks.questionFree'), t('howitworks.answerFree')],
              [t('howitworks.questionUpload'), t('howitworks.answerUpload')],
              [t('howitworks.questionMissingDate'), t('howitworks.answerMissingDate')],
              [t('howitworks.questionHeic'), t('howitworks.answerHeic')],
              [t('howitworks.questionGpsExport'), t('howitworks.answerGpsExport')],
              [t('howitworks.questionEdit'), t('howitworks.answerEdit')],
              [t('howitworks.questionRefresh'), t('howitworks.answerRefresh')],
              [t('howitworks.questionLossless'), t('howitworks.answerLossless')],
              [t('howitworks.questionZIP'), t('howitworks.answerZIP')],
            ].map(([question, answer]) => (
              <details key={question} className="group px-5 py-4">
                <summary className="cursor-pointer list-none text-sm font-semibold text-ink marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {question}
                    <span className="text-lg font-normal text-muted transition group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-6 pt-6 text-center sm:px-6">
          <p className="font-serif text-2xl">{t('howitworks.ctaTitle')}</p>
          <button type="button" onClick={onChoose} className="btn-accent mt-4 px-6 py-3 text-base">{t('hero.choose')}</button>
          <p className="mt-3 text-xs text-muted">{t('closingCall.foot')}</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
