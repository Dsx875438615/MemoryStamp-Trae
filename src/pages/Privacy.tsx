import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'

const BASE = import.meta.env.BASE_URL

export default function Privacy() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-4xl px-4 pb-8 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Privacy</p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl">
            Your photos never leave your device.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            MemoryStamp is a static website. There is no photo server, no account system and no
            analytics script. Everything you see here happens inside your browser tab.
          </p>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="card p-6">
              <h2 className="font-serif text-xl">Stays on your device</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
                {[
                  'The photo bytes you choose',
                  'EXIF capture dates and camera details',
                  'GPS coordinates, if present',
                  'Your typed places, names and notes',
                  'The stamped preview and exported files',
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="text-sage">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <h2 className="font-serif text-xl">What the page downloads</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
                {[
                  'The HTML, CSS and JavaScript of this site',
                  'The example photos shown on the home page',
                  'A small HEIC decoder, only if you open a HEIC photo and your browser cannot decode it natively',
                  'A public place-name dataset, only after you tap “Detect nearby places”',
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="text-sage">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-muted">
                These are ordinary static files from the same site. No photo data is included
                in those requests.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <div className="rounded-[28px] border border-line/70 bg-white/60 p-6 sm:p-9">
            <h2 className="font-serif text-2xl sm:text-3xl">What we do not do</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ['No photo uploads', 'There is no endpoint that accepts image bytes.'],
                ['No accounts', 'We do not ask for an email, name or password.'],
                ['No analytics', 'No third-party tracking pixels or session recording.'],
                ['No advertising', 'No ad network is loaded.'],
                ['No cookies for tracking', 'Only local style preferences are stored.'],
                ['No cloud storage', 'Closing the tab removes your photos from the page.'],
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
          <h2 className="font-serif text-2xl sm:text-3xl">Saved preferences</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Your template, toggles, birthday, name, note and JPEG quality are saved in this
            browser’s local storage so the next visit feels familiar. Photos are not saved there.
            You can remove the preferences at any time by clearing site data in your browser.
          </p>
          <h2 className="mt-8 font-serif text-2xl sm:text-3xl">Exported files</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Exports are new JPEG files created on your device. GPS and camera identifiers are
            removed by default. A complete, trustworthy capture date can be written back into the
            new file so it still sorts correctly in photo apps. The original file is never changed.
          </p>
          <h2 className="mt-8 font-serif text-2xl sm:text-3xl">Questions about privacy</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            This project deliberately has no contact form and no server that receives personal
            data. If you are auditing the code, the full source and the browser tests are part of
            the project repository.
          </p>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-8 pt-6 text-center sm:px-6">
          <a href={BASE} className="btn-accent px-6 py-3 text-base">
            Choose Photos
          </a>
          <p className="mt-3 text-xs text-muted">Free · No sign-up · Photos stay on your device</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
