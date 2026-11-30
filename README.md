# MemoryStamp — Phase 0 & 1 Feasibility PoC

This repository is **not the production MemoryStamp website**. It is the Phase 0 + Phase 1
deliverable from `MemoryStamp_Codex_Development_Spec.md`:

- **Phase 0** — a runnable project skeleton (Vite + React + TypeScript), with type checking,
  production build and automated tests.
- **Phase 1** — one complete single-photo loop, verified on real file bytes:

```
JPEG/PNG File
  → read raw EXIF with exifr (DateTimeOriginal / OffsetTimeOriginal / GPS / Orientation)
  → decode pixels without the browser double-applying orientation
  → preview the correctly rotated photo
  → add an information bar BELOW the photo (never over it)
  → encode JPEG and write a fresh, minimal EXIF block
  → decode + re-parse the exported JPEG and verify size, date, orientation and GPS removal
```

Everything runs locally in the browser. No photo bytes, EXIF, GPS, filenames or analytics
leave the tab.

**Live demo:** <https://dsx875438615.github.io/MemoryStamp-Trae/> — deployed by the included
GitHub Actions workflow and verified with the online E2E suite on 2026-11-30.

## Quick start (no prior frontend experience needed)

1. Install **Node.js 20 or newer** (22 LTS recommended) from <https://nodejs.org/>.
2. Open a terminal in this folder (`memorystamp/`).
3. Install dependencies once:

   ```bash
   npm install
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open the URL printed in the terminal (usually <http://localhost:5173>).
6. Drop a **JPEG or PNG** into the page. Compare the two previews, then click
   **Export JPEG and verify**. The browser downloads `*_memorystamp.jpg`, and the
   Verification panel lists the checks re-read from that exact file.
7. Click **Download ZIP** to download the same verified JPEG inside `memorystamp-YYYY-MM.zip`.
   This is a single-photo ZIP; batch ZIP is not part of this phase.

If the terminal reports a missing command, make sure you are inside the folder that contains
`package.json`.

## What is validated (and how)

| Area | Result | Evidence |
|---|---|---|
| TypeScript type check | PASS | `docs/test-results/typecheck.txt` |
| Production build | PASS | `docs/test-results/build.txt` |
| Unit/integration tests | **62 / 62 passed** | `docs/test-results/unit.txt` |
| Tests under other timezones | **62 / 62** in UTC, Asia/Shanghai, America/Los_Angeles | `docs/test-results/unit-tz-los-angeles.txt` |
| Chromium E2E at site root | **43 / 43 checks passed** | `docs/test-results/e2e-root.txt` |
| Chromium E2E at `/memorystamp/` subpath | **43 / 43 checks passed** | `docs/test-results/e2e-subpath.txt` |
| Chromium E2E on the live GitHub Pages URL | **43 / 43 checks passed** | `docs/test-results/e2e-online.txt` |
| Single photo, EXIF date + GPS + Orientation 6 | PASS | E2E scenario 1, screenshots |
| No-EXIF photo (no fabricated date) | PASS | E2E scenario 2 |
| Transparent PNG → white-flattened JPEG | PASS | E2E scenario 3 |
| Corrupt/undecodable file error | PASS | E2E scenario 4 |
| Manual date correction writes EXIF | PASS | E2E scenario 5 |
| Date-only EXIF (no invented time) | PASS | E2E scenario 6 |
| Single-photo ZIP download (Web Worker) | PASS | E2E scenario 1 ZIP checks |
| Every HTML/CSS/JS/favicon/worker asset loads under the base path | PASS | E2E P2 |
| No off-origin network requests | PASS | E2E P1 |

Detailed results, measured limitations and untested items: **[docs/FEASIBILITY.md](docs/FEASIBILITY.md)**.

Screenshots: [editor](docs/screenshots/phase1-editor.png) ·
[verified export](docs/screenshots/phase1-verified.png).

## Commands

```bash
npm run dev        # development server
npm run typecheck  # TypeScript only
npm test           # unit + metadata round-trip tests (Vitest)
npm run test:tz    # unit tests in two additional timezones
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build (default port 4173)
```

### Browser end-to-end test

The E2E test uses Playwright and a real Chromium:

```bash
npx playwright install --with-deps chromium
npm run build
npm run preview -- --port 4173         # leave this running in another terminal
npm run test:e2e
```

To verify a **subpath build** exactly like `username.github.io/memorystamp/`:

```bash
VITE_BASE_PATH=/memorystamp/ npm run build
rm -rf /tmp/pages-site && mkdir -p /tmp/pages-site
cp -r dist /tmp/pages-site/memorystamp
(cd /tmp/pages-site && python3 -m http.server 4180)
# in another terminal:
E2E_BASE_URL=http://127.0.0.1:4180/memorystamp/ npm run test:e2e
```

The E2E test uploads `tests/fixtures/*`, exports real JPEGs and a ZIP, re-parses the
downloaded bytes with exifr/jpeg-js/fflate, and fails if any asset under the base path
returns HTTP 4xx/5xx. Screenshots are refreshed in `docs/screenshots/`.

### Regenerating test photos

The fixtures are committed, so this is optional. Regeneration needs ImageMagick (`convert`)
and injects synthetic EXIF with piexifjs:

```bash
npm run fixtures
```

Fixtures contain no real person's data.

## Deploy to GitHub Pages (zero coding)

![GitHub Pages deployment steps](docs/deployment/github-pages-steps.svg)

> 示意图，非 GitHub 真实截图；界面文字以 GitHub 当前版本为准。

1. **Create the repository.** Sign in to GitHub → **New repository** → name it
   `memorystamp` → choose **Public** → **Create repository**.
2. **Upload this project.** Use GitHub Desktop (“Add local repository” → publish) or the
   browser’s **Add file → Upload files**. Upload the project contents, **not**
   `node_modules/` or `dist/`.
3. **Enable Pages.** In the repository: **Settings → Pages → Build and deployment**.
4. **Set Source to “GitHub Actions”.** Do not choose “Deploy from a branch”. The workflow is
   already at `.github/workflows/deploy-pages.yml`.
5. **Push to `main`.** The workflow runs **Deploy to GitHub Pages**: it installs, type-checks,
   tests, builds with the correct base path, and deploys.
6. **Open** `https://<your-username>.github.io/<repository-name>/`. This repository is
   already live at <https://dsx875438615.github.io/MemoryStamp-Trae/>.

The workflow automatically uses `/<repository-name>/` for project sites and `/` for a
`<username>.github.io` root site. If you attach a **custom domain**, add a repository
variable **Settings → Secrets and variables → Actions → Variables → New variable** named
`VITE_BASE_PATH` with value `/`, then re-run the workflow.

Common problems:

| Symptom | Fix |
|---|---|
| Page opens but CSS/JS 404 | Repository name must match the base path; or set `VITE_BASE_PATH` explicitly and re-run. |
| Actions fails at deploy | Settings → Pages → Source must be **GitHub Actions**, and the workflow needs `pages: write` / `id-token: write` (already configured). |
| `Configure Pages` returns 403 | The Actions token cannot create a Pages site. A repository admin must enable it once in **Settings → Pages → Source: GitHub Actions**, then re-run the workflow. |
| Old content after push | Wait for the workflow to finish; check the **Actions** tab. |
| Workflow does not run | The workflow listens on `main`. Rename the default branch to `main`, or change `branches: [main]` in the workflow. |

## Deploy to Cloudflare Pages

![Cloudflare Pages deployment steps](docs/deployment/cloudflare-pages-steps.svg)

> 示意图，非 Cloudflare 真实截图。

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select the `memorystamp` repository and the `main` branch.
3. Build settings: **Framework preset: Vite**, **Build command: `npm run build`**,
   **Build output directory: `dist`**.
4. Environment variable (optional): `VITE_BASE_PATH=/` (root deployment is the default).
5. **Save and Deploy**. Every push to `main` rebuilds the site.
6. Add a custom domain under **Custom domains**; keep `VITE_BASE_PATH=/`.

CLI alternative after `npm run build`:

```bash
npx wrangler pages deploy dist --project-name memorystamp
```

`wrangler.toml`, `public/_headers`, `public/.nojekyll` and `public/404.html` are already
included. Cloudflare serves from `/`; GitHub Pages project sites serve from `/<repo>/`.
The single `VITE_BASE_PATH` setting covers both.

## Verify a deployed URL (not just the home page)

The same E2E suite can run against a real deployment:

```bash
E2E_BASE_URL=https://<your-username>.github.io/memorystamp/ npm run test:e2e
```

It performs a real browser upload and verifies:

1. the page and every asset load under the base path (no 404);
2. EXIF date and orientation are read from a JPEG;
3. the watermark preview is generated;
4. the exported JPEG downloads and its bytes are re-parsed (size, date, orientation, GPS);
5. the ZIP downloads, opens, and contains the same verified JPEG;
6. no request leaves the site origin.

> **Online status:** deployed and verified at
> <https://dsx875438615.github.io/MemoryStamp-Trae/>. The GitHub Actions build/deploy succeeded
> and the live-URL E2E run passed **43/43** checks on 2026-11-30. Cloudflare Pages is configured
> but not deployed.

## Deliberately out of scope

- HEIC/HEIF decoding — rejected with a clear "Phase 2" message; never silently accepted.
- Batch import, batch/month-grouped ZIP, 100-photo runs — Phase 3.
- Baby age, travel map, production pages, SEO — later phases.
- Safari/iOS/Android real-device validation — **not tested**; see FEASIBILITY.md.
- `OffsetTimeOriginal` writing — piexifjs 1.0.6 has no definition for this tag. The local
  wall-clock time is preserved unchanged; the limitation is shown in the UI report.

## Repository map

```
src/
  features/exif/        read raw EXIF, build minimal export EXIF
  features/render/      orientation matrix, bar layout, canvas renderer, templates
  features/stamp/       watermark content rules and honest date notices
  features/export/      JPEG encode, EXIF insert, export verification, ZIP
  workers/              ZIP compression Web Worker (base-path aware)
  poc/                  Phase 1 single-photo UI
  utils/                date parsing, file rules, JPEG/PNG metadata stripping
public/                 favicon, 404, .nojekyll, Cloudflare _headers
.github/workflows/      GitHub Pages build + deploy
tests/
  *.test.ts             Vitest unit + Node EXIF/ZIP tests
  e2e/single-photo.mjs  real Chromium scenario run (root or subpath)
  fixtures/             generated sample photos (no private data)
scripts/                fixture generator
docs/                   feasibility, task list, test cases, deployment guides
```

## Privacy model

- EXIF is read from the original `File` in memory.
- Decoding uses a metadata-stripped copy so orientation is applied exactly once.
- Rendering uses the Canvas API; export uses `canvas.toBlob` + a new EXIF block built from an
  allow-list. Original EXIF is never copied.
- The export verification step re-reads the produced file and fails loudly if GPS, camera
  metadata or a wrong orientation reaches it.
- There is no server component, upload endpoint, analytics call or external font/CDN request.
