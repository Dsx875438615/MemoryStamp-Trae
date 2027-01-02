import { useTranslation } from 'react-i18next'
import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'

const DATA = import.meta.env.BASE_URL + 'geo/2026-11-30-cities5000-v1/'

export default function Credits({ onChoose }: { onChoose: () => void }) {
  const { t } = useTranslation()
  return <div className="min-h-screen">
    <SiteHeader />
    <main className="mx-auto max-w-4xl px-4 pt-14 sm:px-6 sm:pt-20">
      <h1 className="font-serif text-4xl leading-tight sm:text-5xl">{t('footer.dataSources')}</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{t('credits.intro')}</p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {[
          ['GeoNames', 'https://www.geonames.org/', 'geonames'],
          ['Natural Earth', 'https://www.naturalearthdata.com/', 'naturalEarth'],
          ['KDBush / geokdbush', 'https://github.com/mourner/geokdbush', 'libraries'],
        ].map(([name, url, key]) => <section key={key} className="card min-w-0 p-6">
          <h2 className="font-serif text-xl">{name}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('credits.' + key)}</p>
          <a href={url} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4">{t('credits.visit')}</a>
        </section>)}
        <section className="card p-6">
          <h2 className="font-serif text-xl">{t('credits.snapshotTitle')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('credits.snapshot')}</p>
          <a href={DATA + 'NOTICE.txt'} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4">{t('credits.notice')}</a>
        </section>
      </div>
      <div className="mt-10 text-center"><button type="button" className="btn-accent px-6 py-3" onClick={onChoose}>{t('hero.choose')}</button></div>
    </main>
    <SiteFooter />
  </div>
}
