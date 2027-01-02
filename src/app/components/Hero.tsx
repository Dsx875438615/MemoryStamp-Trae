import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GALLERY, StampedExample, type ExampleCard } from '@/app/components/ExampleGallery'

const HERO_MAIN: ExampleCard = {
  src: GALLERY[0].src,
  alt: 'A smiling baby in warm morning light at home',
  template: 'diary',
  date: 'June 15, 2024',
  place: 'Home',
  detail: '1 Year, 2 Months',
}

const HERO_SMALL: ExampleCard = {
  src: `${import.meta.env.BASE_URL}examples/family-coast.jpg`,
  alt: 'Parents holding a baby at a coastal lookout at golden hour',
  template: 'signature',
  date: 'April 27, 2024',
  place: 'Big Sur, California',
  detail: '12 Days',
}

interface HeroProps {
  onChoose: () => void
  onFiles: (files: File[]) => void
  onTry: (count: number) => void
  busy?: boolean
}

export default function Hero({ onChoose, onFiles, onTry, busy }: HeroProps) {
  const { t } = useTranslation()
  const [dragging, setDragging] = useState(false)

  return (
    <section
      className="relative"
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        const files = Array.from(event.dataTransfer.files ?? [])
        if (files.length) onFiles(files)
      }}
    >
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-6 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-16">
        <div className="relative z-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {t('hero.badge')}
          </p>
          <h1 className="mt-5 font-serif text-[40px] leading-[1.05] tracking-tight text-ink sm:text-[54px] lg:text-[60px]">
            {t('hero.headline1')}
            <span className="block text-accent">{t('hero.headline2')}</span>
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted sm:text-lg">
            {t('hero.subhead')}
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              className="btn-accent group w-full justify-center px-7 py-3.5 text-base sm:w-auto"
              data-testid="choose-photos"
              onClick={onChoose}
              disabled={busy}
            >
              {busy ? t('hero.opening') : t('hero.choose')}
              <span aria-hidden className="transition group-hover:translate-x-0.5">
                →
              </span>
            </button>
            <a
              href={`${import.meta.env.BASE_URL}how-it-works/`}
              className="inline-flex items-center justify-center rounded-full border border-line bg-white/60 px-5 py-3 text-sm font-medium text-ink transition hover:border-accent/50 hover:bg-white"
            >
              {t('hero.seeHow')}
            </a>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-sage">✓</span> {t('hero.bulletFree')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-sage">✓</span> {t('hero.bulletNoSignup')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-sage">✓</span> {t('hero.bulletPrivate')}
            </span>
          </div>
          <p className="mt-3 text-xs text-muted">{t('hero.supportedFormats')}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn text-xs"
              data-testid="try-one-example"
              onClick={() => onTry(1)}
              disabled={busy}
            >
              {t('hero.tryOne')}
            </button>
            <button
              type="button"
              className="btn text-xs"
              data-testid="try-three-examples"
              onClick={() => onTry(3)}
              disabled={busy}
            >
              {t('hero.tryThree')}
            </button>
          </div>
          <p className="mt-2 max-w-md text-[11px] leading-relaxed text-muted">{t('hero.sampleNote')}</p>
        </div>

        <div className="relative mx-auto w-full max-w-[520px]">
          <div
            className={`pointer-events-none absolute -inset-2 sm:-inset-6 rounded-[40px] border-2 border-dashed transition ${
              dragging ? 'border-accent bg-accent/[0.06] opacity-100' : 'border-transparent opacity-0'
            }`}
          />
          <div className="absolute -right-2 -top-8 sm:-right-6 h-48 w-48 rounded-full bg-[#e7d9c7]/60 blur-3xl" aria-hidden />
          <div className="relative">
            <StampedExample
              card={HERO_MAIN}
              priority
              className="w-full rotate-[1.2deg] sm:ml-auto sm:w-[86%] [&_img]:aspect-[4/5]"
            />
            <StampedExample
              card={HERO_SMALL}
              priority
              className="absolute bottom-[84px] -left-2 hidden w-[56%] -rotate-[2.4deg] shadow-[0_30px_70px_-30px_rgba(38,34,25,0.55)] ring-4 ring-paper sm:block sm:-left-6"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
