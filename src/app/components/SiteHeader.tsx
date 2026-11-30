const BASE = import.meta.env.BASE_URL

function Logo() {
  return (
    <a href={BASE} className="group flex items-center gap-2.5" aria-label="MemoryStamp home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink font-serif text-lg text-cream shadow-sm transition group-hover:bg-[#353026]">
        M
      </span>
      <span className="font-serif text-[21px] tracking-tight text-ink">MemoryStamp</span>
    </a>
  )
}

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm text-muted sm:gap-2">
          <a
            href={`${BASE}how-it-works/`}
            className="rounded-full px-3 py-2 transition hover:bg-white/70 hover:text-ink"
          >
            How it works
          </a>
          <a
            href={`${BASE}privacy/`}
            className="rounded-full px-3 py-2 transition hover:bg-white/70 hover:text-ink"
          >
            Privacy
          </a>
        </nav>
      </div>
    </header>
  )
}
