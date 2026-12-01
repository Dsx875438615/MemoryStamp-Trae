const BASE = import.meta.env.BASE_URL

export default function SiteFooter() {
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
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            Add the date, the place, and how they grew. A quiet way to keep the little
            details of family photos — without giving your memories to a server.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Explore</p>
          <ul className="mt-3 space-y-2 text-sm text-ink/80">
            <li>
              <a className="transition hover:text-accent" href={BASE}>
                Add a stamp
              </a>
            </li>
            <li>
              <a className="transition hover:text-accent" href={`${BASE}how-it-works/`}>
                How it works
              </a>
            </li>
            <li>
              <a className="transition hover:text-accent" href={`${BASE}privacy/`}>
                Privacy
              </a>
            </li>
            <li>
              <a
                className="transition hover:text-accent"
                href={`${BASE}geo/2026-11-30-cities5000-v1/NOTICE.txt`}
                target="_blank"
                rel="noreferrer"
              >
                Data sources &amp; credits
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Good to know</p>
          <ul className="mt-3 space-y-2 text-sm text-ink/80">
            <li>Free, no account</li>
            <li>JPG, PNG, HEIC</li>
            <li>Photos never leave your device</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} MemoryStamp. Made for the photos you keep.</p>
          <p>All processing happens in your browser.</p>
        </div>
      </div>
    </footer>
  )
}
