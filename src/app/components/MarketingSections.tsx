interface MarketingProps {
  onChoose: () => void
}

const STEPS = [
  {
    number: '01',
    title: 'Choose your photos',
    body: 'Pick a few favourites or a whole folder — up to 100 at once. JPG, PNG and iPhone HEIC all work.',
  },
  {
    number: '02',
    title: 'Add the little details',
    body: 'Dates come from the photo when they exist. Add a place, a birthday, or a few words for the moment.',
  },
  {
    number: '03',
    title: 'Keep and share',
    body: 'Download a clean JPEG or tidy ZIP files. The original photos are never changed or uploaded.',
  },
]

export function HowStrip() {
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="how-heading">
      <div className="rounded-[32px] border border-line/70 bg-white/55 px-5 py-10 sm:px-10 sm:py-12">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Three quiet steps</p>
          <h2 id="how-heading" className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
            From camera roll to keepsake.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted">
            No account to create, no gallery to manage. Finish one photo or a hundred,
            right in this tab.
          </p>
        </div>
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="rounded-2xl border border-line/70 bg-cream p-5">
              <span className="font-serif text-2xl text-accent/70">{step.number}</span>
              <h3 className="mt-2 font-serif text-lg text-ink">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PrivacyBand() {
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="grid gap-8 rounded-[32px] bg-ink px-6 py-10 text-cream sm:px-10 sm:py-12 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d7b8a3]">
            Private by design
          </p>
          <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
            Your memories stay yours.
          </h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-cream/70">
            Photos are read, stamped and packed inside your browser. There is no upload,
            no account, and no analytics watching what you add. Close the tab and the
            photos are gone from our side — they never left your device.
          </p>
          <a
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cream underline decoration-cream/30 underline-offset-4 hover:decoration-cream"
            href={`${import.meta.env.BASE_URL}privacy/`}
          >
            Read our privacy promise
            <span aria-hidden>→</span>
          </a>
        </div>
        <ul className="space-y-3 text-sm">
          {[
            ['No uploads', 'Image bytes never touch a server.'],
            ['No account', 'Open the page and start.'],
            ['No tracking', 'No analytics scripts or third-party pixels.'],
            ['Clean exports', 'GPS and camera details are removed by default.'],
          ].map(([title, body]) => (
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
  return (
    <section className="mx-auto max-w-3xl px-4 text-center sm:px-6">
      <p className="font-serif text-2xl leading-snug text-ink sm:text-3xl">
        The next photo is already a memory.
      </p>
      <p className="mt-2 text-sm text-muted">Add its date, place and story in a few seconds.</p>
      <button
        type="button"
        className="btn-accent mt-5 px-7 py-3.5 text-base"
        data-testid="choose-photos-bottom"
        onClick={onChoose}
      >
        Choose Photos
      </button>
      <p className="mt-3 text-xs text-muted">Free · No sign-up · Photos stay on your device</p>
    </section>
  )
}
