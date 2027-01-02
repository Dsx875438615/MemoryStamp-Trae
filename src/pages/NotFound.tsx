import { useTranslation } from 'react-i18next'
import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'

export default function NotFound({ onChoose }: { onChoose: () => void }) {
  const { t } = useTranslation()
  return <div className="min-h-screen">
    <SiteHeader />
    <main className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24">
      <p className="text-sm font-semibold text-accent">404</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">{t('notFound.title')}</h1>
      <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-muted">{t('notFound.body')}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href={import.meta.env.BASE_URL} className="btn-accent">{t('notFound.home')}</a>
        <button type="button" onClick={onChoose} className="btn">{t('hero.choose')}</button>
      </div>
    </main>
    <SiteFooter />
  </div>
}
