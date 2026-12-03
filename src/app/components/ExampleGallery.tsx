import { useTranslation } from 'react-i18next'
import type { TemplateId } from '@/features/render/templates'
import { TEMPLATES, pickTextColors } from '@/features/render/templates'

export interface ExampleCard {
  src: string
  alt: string
  template: TemplateId
  date: string
  place?: string
  detail: string
}

export function StampedExample({
  card,
  className = '',
  priority = false,
}: {
  card: ExampleCard
  className?: string
  priority?: boolean
}) {
  const template = TEMPLATES[card.template]
  const text = pickTextColors(template.defaultColor)
  const font = template.fontFamilies.primary
  return (
    <figure
      className={`overflow-hidden rounded-[22px] bg-white shadow-[0_24px_60px_-32px_rgba(38,34,25,0.45)] ring-1 ring-black/[0.04] ${className}`}
    >
      <div className="relative overflow-hidden bg-[#e9e3d8]">
        <img
          src={card.src}
          alt={card.alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>
      <figcaption
        className="px-5 py-4"
        style={{ background: template.defaultColor, color: text.primary }}
      >
        <p className="text-[15px] leading-snug" style={{ fontFamily: font }}>
          {card.date}
          {card.place ? ` · ${card.place}` : ''}
        </p>
        <p
          className="mt-1 text-[12.5px] leading-snug"
          style={{ color: text.secondary, fontFamily: font }}
        >
          {card.detail}
        </p>
      </figcaption>
    </figure>
  )
}

const BASE = import.meta.env.BASE_URL

export const GALLERY: ExampleCard[] = [
  {
    src: `${BASE}examples/baby-morning.jpg`,
    alt: 'A smiling baby sitting on a bed in soft morning light',
    template: 'diary',
    date: 'June 15, 2024',
    place: 'Home',
    detail: '1 Year, 2 Months',
  },
  {
    src: `${BASE}examples/toddler-steps.jpg`,
    alt: 'A toddler taking first steps toward a parent in a sunlit room',
    template: 'signature',
    date: 'August 3, 2024',
    place: 'First steps',
    detail: '1 Year, 4 Months',
  },
  {
    src: `${BASE}examples/family-picnic.jpg`,
    alt: 'Parents and a newborn resting on a picnic blanket in a park',
    template: 'cinema',
    date: 'May 5, 2024',
    place: 'Willow Park',
    detail: '1 Month, 8 Days',
  },
]

export default function ExampleGallery({ onTry }: { onTry?: (count: number) => void }) {
  const { t } = useTranslation()

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="examples-heading">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          {t('exampleGallery.eyebrow')}
        </p>
        <h2 id="examples-heading" className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
          {t('exampleGallery.title')}
        </h2>
        <p className="mt-3 text-base leading-relaxed text-muted">{t('exampleGallery.sub')}</p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-3 sm:gap-5">
        {GALLERY.map((card, index) => (
          <StampedExample
            key={card.src}
            card={card}
            className={`[&_img]:aspect-[4/5] ${
              index === 1 ? 'sm:mt-8' : index === 2 ? 'sm:mt-16' : ''
            }`}
          />
        ))}
      </div>

      {onTry ? (
        <>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              className="btn text-sm"
              data-testid="gallery-try-one"
              onClick={() => onTry(1)}
            >
              {t('hero.tryOne')}
            </button>
            <button
              type="button"
              className="btn-accent text-sm"
              data-testid="gallery-try-three"
              onClick={() => onTry(3)}
            >
              {t('hero.tryThree')}
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">{t('hero.sampleNote')}</p>
        </>
      ) : null}
    </section>
  )
}
