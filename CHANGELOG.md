# CHANGELOG

## [0.2.0] — 2026-11-29

Static deployment compatibility and single-photo ZIP.

### Added

- `VITE_BASE_PATH` driven Vite `base`, covering GitHub Pages project subpaths, user sites,
  custom domains and Cloudflare Pages root deployments.
- GitHub Actions workflow `.github/workflows/deploy-pages.yml`: typecheck, test, build and
  deploy on every push to `main`, with automatic base-path resolution and a repository
  variable override for custom domains.
- Cloudflare Pages config (`wrangler.toml`), `public/_headers`, `public/.nojekyll`, a static
  `404.html` and a base-aware favicon.
- Single-photo ZIP download (`fflate`) running in a Web Worker, with a main-thread fallback.
  The archive contains the already-verified JPEG and is named `memorystamp-YYYY-MM.zip`.
- Illustrated, zero-experience deployment guides in README plus SVG diagrams.
- E2E coverage for ZIP, Worker asset loading, and asset 404s under a subpath.
- Unit tests for ZIP contents and archive naming (62 tests total).

### Verified

- Root build: 43/43 Chromium E2E checks.
- `/memorystamp/` subpath build: 43/43 Chromium E2E checks, including the ZIP Worker loaded
  from `./assets/zipWorker-*.js` and zero failed assets.
- Type check, 62 unit/integration tests, and tests in three timezones.

### Not verified / blocked

- No public GitHub Pages or Cloudflare Pages deployment: the environment has no Git
  repository, GitHub login or Cloudflare token. Live-URL acceptance is **not claimed**.
- GitHub Actions was not executed on GitHub; the same commands were run locally.
- Batch/month-grouped ZIP is still Phase 3; this release ships a single-photo ZIP only.

## [0.1.0] — 2026-11-22

Phase 0 + Phase 1 feasibility deliverable. Single-photo loop only.

### Added

- Vite + React 18 + TypeScript + Tailwind project skeleton with typecheck, build and test scripts.
- Raw EXIF reading with `exifr` (`reviveValues: false`) so `DateTimeOriginal` is never timezone-shifted.
- EXIF date parser with leap-year/month-length validation, date-only support and explicit invalid states.
- EXIF orientation 1–8 transform matrix and canvas renderer.
- Pre-decode EXIF/eXIf stripping so browsers cannot apply orientation twice.
- Bottom information bar layout engine: wrapping, hard breaks, font clamping, zero height when empty.
- Three stamp templates and optional date/time/location/note fields.
- Manual date/time correction with clear provenance labelling.
- JPEG export with a fresh minimal EXIF block (Orientation=1, DateTimeOriginal only when complete).
- Export verification that re-decodes and re-parses the produced file (size, date, orientation, GPS, camera tags).
- Privacy UI: GPS hidden by default, explicit reveal; no off-origin requests.
- 60 Vitest tests and a 37-check Playwright Chromium E2E scenario.
- Non-private fixtures: full EXIF + GPS + orientation 6, date-only, no EXIF, transparent PNG, corrupt file.
- Documentation: feasibility report, task list, test cases, dependency licenses, deployment notes.

### Fixed during validation

- **Double rotation:** Chromium 131 ignores `imageOrientation: 'none'` for Blob sources, so the browser was already applying EXIF orientation. Pixels are now decoded from a metadata-stripped copy before our own transform.
- **Silent import error:** the compact drop zone did not render the import error after a photo was already loaded.

### Known limitations

- `OffsetTimeOriginal` cannot be written by piexifjs 1.0.6; the limitation is shown as a NOTE in the export report.
- HEIC/HEIF, batch/ZIP, 100-photo runs, baby age, maps and production pages are not implemented.
- Safari, Firefox, iOS and Android are not tested.
- DPI is not preserved.
- Large-file and 100-photo memory behaviour is not measured.
