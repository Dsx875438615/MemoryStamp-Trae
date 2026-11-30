# Dependency licenses (direct dependencies)

Verified against the installed `node_modules/*/package.json` on 2026-11-22.

## Runtime

| Package | Version | License | Purpose |
|---|---|---|---|
| react | 18.3.1 | MIT | UI |
| react-dom | 18.3.1 | MIT | UI |
| exifr | 7.1.3 | MIT | EXIF reading |
| piexifjs | 1.0.6 | MIT | EXIF writing |
| fflate | 0.8.2 | MIT | ZIP creation (Worker) |

## Development / build / test

| Package | Version | License | Purpose |
|---|---|---|---|
| vite | 6.0.3 | MIT | Build/dev server |
| @vitejs/plugin-react | 4.3.4 | MIT | React plugin |
| typescript | 5.6.3 | Apache-2.0 | Type checking |
| tailwindcss | 3.4.17 | MIT | Styles |
| postcss | 8.4.49 | MIT | CSS pipeline |
| autoprefixer | 10.4.20 | MIT | CSS pipeline |
| vitest | 3.2.4 | MIT | Unit/integration tests |
| playwright | 1.49.1 | Apache-2.0 | Browser E2E (dev only) |
| jpeg-js | 0.4.4 | BSD-3-Clause | JPEG encode/decode in tests (dev only) |
| @types/node | 22.10.2 | MIT | Types |
| @types/react | 18.3.12 | MIT | Types |
| @types/react-dom | 18.3.1 | MIT | Types |

## Notes

- `package-lock.json` pins the full transitive dependency tree used by the build and tests.
- This inventory covers **direct** dependencies only. A formal legal review of transitive
  licenses has **not** been performed; that is required before commercial publication.
- Playwright and jpeg-js are development-only and are not shipped in `dist/`.
- No web fonts, icon packs, analytics SDKs or remote scripts are included.
