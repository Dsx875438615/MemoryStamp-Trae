# Deployment (GitHub Pages & Cloudflare Pages)

> Status: **GitHub Pages is deployed and verified** at
> <https://dsx875438615.github.io/MemoryStamp-Trae/>. The Actions build and deploy jobs
> succeeded, and the live-URL E2E run passed **43/43** checks on 2026-11-30. Cloudflare Pages
> is configured but **not deployed** (no Cloudflare token), so no Cloudflare live URL is claimed.

## What makes the same build work on both targets

`vite.config.ts` reads `VITE_BASE_PATH`:

| Host | URL shape | `VITE_BASE_PATH` |
|---|---|---|
| GitHub Pages project site | `https://user.github.io/MemoryStamp-Trae/` | `/MemoryStamp-Trae/` (automatic) |
| GitHub Pages user site | `https://user.github.io/` | `/` (automatic) |
| GitHub Pages + custom domain | `https://example.com/` | `/` (repository variable) |
| Cloudflare Pages | `https://memorystamp.pages.dev/` | `/` (default) |
| Cloudflare + custom domain | `https://example.com/` | `/` (default) |

The GitHub Actions workflow computes the value; you normally do not edit anything.

Resources already base-aware:

- `index.html` script/CSS tags: rewritten by Vite.
- favicon: `%BASE_URL%favicon.svg`.
- ZIP Web Worker: `new Worker(new URL('../../workers/zipWorker.ts', import.meta.url), { type: 'module' })`
  → emitted as `assets/zipWorker-*.js` and loaded from the base path (verified).
- No WASM or external font files exist in this phase, so there is nothing else to rewrite.

## GitHub Pages

1. Create a **public** repository named `memorystamp`.
2. Push this project to `main` (do not commit `node_modules/` or `dist/`).
3. Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. The included `.github/workflows/deploy-pages.yml` runs on every push to `main`:
   install → typecheck → tests → build with the computed base → deploy.
5. Open `https://<user>.github.io/<repository-name>/`. This repository is live at
   <https://dsx875438615.github.io/MemoryStamp-Trae/>.

If `actions/configure-pages` returns **403 "Resource not accessible by integration"**, the
Actions token cannot create the Pages site. A repository admin must open
**Settings → Pages → Build and deployment → Source: GitHub Actions** once, then re-run the
workflow. This is the only manual step; later pushes deploy automatically.

If you use a custom domain, create a repository variable
**Settings → Secrets and variables → Actions → Variables** named `VITE_BASE_PATH` with value
`/`, then re-run the workflow. Page-level screenshots are in the README (`docs/deployment/`).

## Cloudflare Pages

1. Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick the repository and `main`.
3. Build command `npm run build`; output directory `dist`; Node 20 (`.nvmrc` is included).
4. Optional environment variable `VITE_BASE_PATH=/` (root is already the default).
5. Deploy. Add a custom domain under **Custom domains**.

CLI:

```bash
npm run build
npx wrangler pages deploy dist --project-name memorystamp
```

`wrangler.toml` and `public/_headers` are included. GitHub Pages ignores `_headers`; it is
there for Cloudflare’s security headers and immutable asset caching.

## Local verification that was actually run

```bash
# Root (Cloudflare-like)
npm run build
npm run preview -- --port 4173
npm run test:e2e

# GitHub Pages project subpath
VITE_BASE_PATH=/memorystamp/ npm run build
mkdir -p /tmp/pages-site
cp -r dist /tmp/pages-site/memorystamp
(cd /tmp/pages-site && python3 -m http.server 4180)
E2E_BASE_URL=http://127.0.0.1:4180/memorystamp/ npm run test:e2e
```

Both runs: **43/43 checks**, including:
- EXIF read, watermark preview, JPEG export and byte-level re-parse;
- ZIP download, unpack, and re-parse of the contained JPEG;
- Worker asset loaded from `./assets/zipWorker-*.js`;
- zero HTTP ≥ 400 for HTML/CSS/JS/favicon/worker under the base path;
- zero off-origin requests.

Logs: `docs/test-results/e2e-root.txt`, `docs/test-results/e2e-subpath.txt`.

## Live-URL acceptance (blocked until credentials exist)

```bash
E2E_BASE_URL=https://<user>.github.io/memorystamp/ npm run test:e2e
# or
E2E_BASE_URL=https://<project>.pages.dev/ npm run test:e2e
```

This performs the full upload → EXIF → watermark → JPEG → ZIP flow against the public URL.
It does **not** merely check that the home page returns 200.

Required to unblock:

- GitHub: a repository containing this code, with Pages enabled for GitHub Actions, and
  Actions run permission; or
- Cloudflare: a Pages project connected to the repo, or a `CLOUDFLARE_API_TOKEN` /
  `CLOUDFLARE_ACCOUNT_ID` pair for `wrangler`.

Provide one of these and the live run can be executed and logged. Until then the status is
**NOT VERIFIED ONLINE**, regardless of the local results.

## Out of scope

- Custom domain DNS setup, CI secrets, monitoring, legal pages, SEO.
- GitHub Actions execution itself: the workflow was reviewed but not run in GitHub (no
  remote repository in this environment). The same commands were run locally.
