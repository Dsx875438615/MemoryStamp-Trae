# TASKS — Phase 0 & 1

Status legend: `[x]` done and verified · `[~]` partial / limited evidence · `[ ]` not started.

Last updated: 2026-11-29

## Phase 0 — Project skeleton

- [x] Create Vite + React 18 + TypeScript project (`/workspace/memorystamp`)
- [x] Add Tailwind CSS (local build, no external font/CDN)
- [x] Add npm scripts: `dev`, `build`, `preview`, `typecheck`, `test`, `test:tz`, `test:e2e`, `fixtures`
- [x] Configure Vitest (Node environment, `tests/**/*.test.ts`)
- [x] Configure path alias `@/*`
- [x] Pin direct dependencies and commit `package-lock.json`
- [x] Add `.gitignore`
- [x] Add `README.md` with zero-experience run instructions
- [x] Add dependency license inventory (`docs/DEPENDENCIES.md`)
- [x] Production build succeeds (`npm run build`)
- [x] Document that this is a PoC, not the production site
- [x] Add `VITE_BASE_PATH` base-path handling for root and `/<repo>/` deployments
- [x] Add GitHub Actions Pages workflow (typecheck, test, build, deploy)
- [x] Add Cloudflare Pages config, `_headers`, `.nojekyll`, `404.html`, favicon
- [x] Add illustrated deployment guide to README
- [x] Add live-URL E2E mode (`E2E_BASE_URL`)

## Phase 1 — Single-photo feasibility loop

### Import and metadata

- [x] Accept JPEG/PNG from file picker and drag-and-drop
- [x] Validate extension/MIME, 0-byte files and the 50 MB limit
- [x] Reject HEIC/HEIF with an explicit “Phase 2” message (no silent accept)
- [x] Read EXIF with `exifr` directly from the original `File`
- [x] Keep `DateTimeOriginal` as a raw string (`reviveValues: false`) — no timezone shift
- [x] Parse and validate calendar dates (leap years, month lengths, all-zero placeholder)
- [x] Handle `valid` / `missing` / `invalid` / `parse_error` metadata states
- [x] Extract Orientation (1–8) and normalize invalid values to 1
- [x] Extract GPS and hide coordinates by default; reveal only on demand
- [x] Display raw date, offset, local calendar date, decoded pixels and camera fields

### Rendering

- [x] Decode pixels with EXIF stripped first, so orientation is applied exactly once
- [x] Implement EXIF orientation matrices 1–8 and width/height swapping
- [x] Show an “original, orientation applied” preview
- [x] Show a “with bottom stamp bar” preview
- [x] Bar is appended below the photo; photo pixels are never cropped or overlaid
- [x] Auto-wrap long text, hard-break long words, grow the bar with lines
- [x] Empty fields contribute no placeholders and no bar height
- [x] Three templates: minimal white, warm diary, dark film
- [x] Optional date/time/location/note fields
- [x] Manual date/time correction; only complete date+time is written to EXIF
- [x] Block export when the date field is on but no date exists
- [x] Flatten transparent PNG pixels onto white

### Export and verification

- [x] Encode JPEG at a user-selectable quality (default 0.92)
- [x] Build a fresh minimal EXIF block (Orientation=1, DateTimeOriginal only when complete)
- [x] Never copy source GPS, camera model, serial number, owner or maker note
- [x] Provide a native download plus a “Download again” link
- [x] Re-decode the exported JPEG and compare width/height
- [x] Re-parse exported EXIF and compare the date string exactly
- [x] Verify Orientation=1 and GPS/camera metadata absence
- [x] Report each check as PASS/FAIL/NOTE in the UI
- [x] Document the `OffsetTimeOriginal` write limitation honestly

### Tests and documentation

- [x] 62 unit/integration tests passing
- [x] Tests pass in UTC, Asia/Shanghai, America/Los_Angeles
- [x] Real Chromium E2E at the site root: 43 checks passing
- [x] Real Chromium E2E at `/memorystamp/` subpath: 43 checks passing
- [x] Generated non-private sample fixtures (with/without EXIF, GPS, orientation 6, date-only, PNG alpha, corrupt)
- [x] Record discovered bugs and fixes (double rotation, hidden import error)
- [x] `docs/FEASIBILITY.md` with PASS/PARTIAL/NOT TESTED separation
- [x] `docs/TEST_CASES.md`
- [x] Screenshots of the editor and verification panel

### ZIP (single photo, deployment scope)

- [x] Create `memorystamp-YYYY-MM.zip` from the verified JPEG
- [x] Run compression in a base-path-aware Web Worker with a main-thread fallback
- [x] Provide a “Download ZIP” button and a “Download ZIP again” link
- [x] Unit test ZIP contents/naming; E2E unpack and re-parse the JPEG
- [ ] Batch ZIP and month grouping (Phase 3)

### Deployment verification

- [x] Root-path production build and full browser E2E
- [x] `/memorystamp/` subpath production build and full browser E2E
- [x] Confirm HTML/CSS/JS/favicon/Worker all load under the base path with no 404
- [x] Confirm no off-origin requests
- [ ] **Live GitHub Pages deployment and online acceptance** — blocked: no repository/GitHub login
- [ ] **Live Cloudflare Pages deployment and online acceptance** — blocked: no Cloudflare token
- [ ] GitHub Actions run on GitHub — not executed in this environment

## Phase 2 — HEIC and compatibility (not started)

- [ ] Decode HEIC/HEIF in a worker
- [ ] Verify on real iPhone Safari and Android Chrome
- [ ] Test Safari’s `createImageBitmap`, `canvas.toBlob` and download behaviour
- [ ] Decide whether to keep or replace piexifjs for extended EXIF tags
- [ ] Test a real 50 MB photo and measure peak memory

## Phase 3 — Batch, ZIP, 100 photos (not started)

- [ ] Sequential queue with per-file status
- [ ] 100-photo memory/performance test
- [ ] ZIP grouping by capture month
- [ ] Duplicate and mixed-format sample set

## Phase 4+ — Production product (not started)

- [ ] Production static site and content pages
- [ ] LocalStorage preferences
- [ ] SEO, privacy/terms pages, deployment
- [ ] Baby age and map features
