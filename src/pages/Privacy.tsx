import { useTranslation } from 'react-i18next'
import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'

export default function Privacy({ onChoose }: { onChoose: () => void }) {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-4xl px-4 pb-8 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{t('privacy.eyebrow')}</p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">{t('privacy.title')}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{t('privacy.sub')}</p>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="card p-6">
              <h2 className="font-serif text-xl">{t('privacy.staysDeviceTitle')}</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
                {[
                  t('privacy.devicePhotoBytes'),
                  t('privacy.deviceExif'),
                  t('privacy.deviceGps'),
                  t('privacy.deviceTyped'),
                  t('privacy.deviceStamped'),
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="text-sage">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <h2 className="font-serif text-xl">{t('privacy.downloadsTitle')}</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
                {[
                  t('privacy.downloadHtml'),
                  t('privacy.downloadExamples'),
                  t('privacy.downloadHeic'),
                  t('privacy.downloadGeo'),
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="text-sage">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-muted">{t('privacy.downloadsNote')}</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <div className="rounded-[28px] border border-line/70 bg-white/60 p-6 sm:p-9">
            <h2 className="font-serif text-2xl sm:text-3xl">{t('privacy.notDoTitle')}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                [t('privacy.notUploadTitle'), t('privacy.notUploadBody')],
                [t('privacy.notAccountsTitle'), t('privacy.notAccountsBody')],
                [t('privacy.notAnalyticsTitle'), t('privacy.notAnalyticsBody')],
                [t('privacy.notAdsTitle'), t('privacy.notAdsBody')],
                [t('privacy.notCookiesTitle'), t('privacy.notCookiesBody')],
                [t('privacy.notCloudTitle'), t('privacy.notCloudBody')],
              ].map(([title, body]) => (
                <div key={title} className="flex gap-3">
                  <span className="mt-0.5 text-accent">—</span>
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
          <h2 className="font-serif text-2xl sm:text-3xl">{t('privacy.savedPrefsTitle')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('privacy.savedPrefsBody')}</p>
          <h2 className="mt-8 font-serif text-2xl sm:text-3xl">{t('privacy.exportedFilesTitle')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('privacy.exportedFilesBody')}</p>
          <h2 className="mt-8 font-serif text-2xl sm:text-3xl">{t('privacy.questionsTitle')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('privacy.questionsBody')}</p>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-8 pt-6 text-center sm:px-6">
          <button type="button" onClick={onChoose} className="btn-accent px-6 py-3 text-base">{t('hero.choose')}</button>
          <p className="mt-3 text-xs text-muted">{t('closingCall.foot')}</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
