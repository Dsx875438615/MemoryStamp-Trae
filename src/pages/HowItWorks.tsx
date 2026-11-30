import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'

const BASE = import.meta.env.BASE_URL

const FORMATS = [
  ['JPG / JPEG', 'Read in the browser and exported as a new JPEG.'],
  ['PNG', 'Transparent areas are placed on a white background.'],
  ['HEIC / HEIF', 'Decoded on your device. Older browsers download a small decoder only when needed.'],
]

const FAQ = [
  {
    question: 'Is MemoryStamp really free?',
    answer:
      'Yes. There is no account, no trial, and no payment step. The whole tool runs as a static website.',
  },
  {
    question: 'Do my photos get uploaded?',
    answer:
      'No. Photos are read from your device with the browser File API and drawn on a canvas in the same tab. There is no image-upload endpoint.',
  },
  {
    question: 'Why is the date missing on some photos?',
    answer:
      'The date comes from the camera’s EXIF metadata. Screenshots, edited images, and some messaging apps remove it. When that happens you can type the real date yourself — we never use the file’s modified time or the current date.',
  },
  {
    question: 'Can I use iPhone HEIC photos?',
    answer:
      'Yes. Modern Safari can decode HEIC itself. Other browsers load a local decoder the first time a HEIC photo is chosen. If a particular HEIC variant cannot be decoded, the app says so instead of failing silently.',
  },
  {
    question: 'Does the exported photo keep my location?',
    answer:
      'No. GPS and camera identifiers are removed by default. The capture date is rewritten only when the date and time are complete and trustworthy. Exact coordinates are printed on the photo only if you turn that option on.',
  },
  {
    question: 'Can I edit one photo differently from the rest?',
    answer:
      'Yes. The date and place belong to each photo. The template, birthday, name, note and quality are shared style settings, so a batch stays consistent.',
  },
  {
    question: 'What happens when I refresh the page?',
    answer:
      'The photos leave the tab. Only your style preferences are remembered in this browser. Original files on your device are never modified.',
  },
  {
    question: 'Is the export lossless?',
    answer:
      'No. V1 exports JPEG at a quality you choose (0.92 by default). HDR and some colour-profile details may change. Keep your originals — MemoryStamp only creates a new copy.',
  },
  {
    question: 'Why are downloads split into several ZIP files?',
    answer:
      'To keep memory predictable, up to 25 photos go into each ZIP. A batch of 100 photos becomes four ZIP files. On phones, download them one at a time if the browser blocks multiple files.',
  },
]

export default function HowItWorks() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-4xl px-4 pb-6 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">How it works</p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">
            A few seconds. A little more memory.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            MemoryStamp adds a quiet information bar below your photo — the date, the place,
            and how your child grew. No account, no upload, no design skills needed.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={BASE} className="btn-accent px-6 py-3 text-base">
              Choose Photos
            </a>
            <a href={`${BASE}privacy/`} className="btn px-5 py-3 text-sm">
              Read the privacy promise
            </a>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                title: '1. Choose photos',
                body: 'Select one photo or up to 100 at once. Drag them onto the page if you prefer. The originals are only read, never changed.',
              },
              {
                title: '2. Add the details',
                body: 'Camera dates are used when they exist. Add a place, a birthday in the style panel, or a short note. Every photo keeps its own date and place.',
              },
              {
                title: '3. Create and keep',
                body: 'Preview the result, choose a template, and create JPEGs. Small batches arrive as one ZIP; larger ones are split into groups of 25.',
              },
            ].map((step) => (
              <div key={step.title} className="card p-6">
                <h2 className="font-serif text-xl">{step.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-8 sm:px-6">
          <div className="rounded-[28px] border border-line/70 bg-white/60 p-6 sm:p-9">
            <h2 className="font-serif text-2xl sm:text-3xl">What you can add</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ['Capture date', 'Read from EXIF, or typed by you. Never guessed.'],
                ['Place', 'A city, a beach, a grandparent’s kitchen — your words.'],
                ['Baby age', 'Calendar-accurate years, months and days from a birthday.'],
                ['Name and note', 'A nickname, a first word, a tiny detail.'],
                ['Three templates', 'Minimal White, Warm Diary and Dark Film.'],
                ['JPEG quality', 'Choose 0.60–1.00. Default is 0.92.'],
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

        <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl">Formats and limits</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                The first version is deliberately simple: one photo at a time in the preview,
                but as many as 100 in a batch.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-ink/85">
                <li>Up to 100 photos per session</li>
                <li>Up to 50 MB per photo</li>
                <li>Output is always JPEG</li>
                <li>25 photos per ZIP file</li>
                <li>No account or cloud storage</li>
              </ul>
            </div>
            <div className="space-y-3">
              {FORMATS.map(([title, body]) => (
                <div key={title} className="rounded-2xl border border-line/70 bg-white/70 p-4">
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <h2 className="font-serif text-2xl sm:text-3xl">The honest details</h2>
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-muted">
            <p>
              <strong className="text-ink">Dates are never invented.</strong> If a photo has no
              EXIF date, the app says so. The file’s modified date is not a capture date. A
              date-only photo keeps its date but does not get a made-up time.
            </p>
            <p>
              <strong className="text-ink">GPS is private by default.</strong> Coordinates can be
              read locally, but they are hidden and are not written into the exported JPEG. If
              you deliberately print coordinates on the stamp, that is your choice.
            </p>
            <p>
              <strong className="text-ink">Originals stay untouched.</strong> A new file is
              created with <code className="rounded bg-white px-1 py-0.5 text-[12px]">_memorystamp.jpg</code>{' '}
              appended. Nothing overwrites the original.
            </p>
            <p>
              <strong className="text-ink">Phones may ask before downloading.</strong> Browsers
              can block several downloads in a row. The ZIP links stay on the page so you can
              tap each one individually.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <h2 className="font-serif text-2xl sm:text-3xl">Questions</h2>
          <div className="mt-5 divide-y divide-line/70 rounded-2xl border border-line/70 bg-white/65">
            {FAQ.map((item) => (
              <details key={item.question} className="group px-5 py-4">
                <summary className="cursor-pointer list-none text-sm font-semibold text-ink marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {item.question}
                    <span className="text-lg font-normal text-muted transition group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-6 pt-6 text-center sm:px-6">
          <p className="font-serif text-2xl">Ready to add the first date?</p>
          <a href={BASE} className="btn-accent mt-4 px-6 py-3 text-base">
            Choose Photos
          </a>
          <p className="mt-3 text-xs text-muted">Free · No sign-up · Photos stay on your device</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
