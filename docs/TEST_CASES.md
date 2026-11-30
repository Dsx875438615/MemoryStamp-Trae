# TEST CASES — Phase 0 & 1

Only the test cases applicable to the Phase 1 single-photo feasibility scope are marked
as executed. Later-phase cases are listed to make the boundary explicit.

Legend: **PASS** verified · **PARTIAL** some layers verified, others not · **NOT RUN** no evidence.

| ID | Case | Expected | Status | Evidence |
|---|---|---|---|---|
| T001 | JPEG with GPS → export | Watermark normal; exported JPEG has no GPS | **PASS** | E2E S1; `tests/exifRoundtrip.test.ts` |
| T002 | Transparent PNG | Renders; export has white background, no black | **PASS** | E2E S3 (top-left pixel RGB > 245) |
| T003 | EXIF Orientation 6 | Upright preview; export not double-rotated | **PASS** | E2E S1: 1600×1200 raw → 1200 wide upright → exported 1200×1789, Orientation=1 |
| T004 | Corrupt `.jpg` | Readable error; other photos unaffected; can continue | **PASS** | E2E S4 (single-photo version of the batch rule) |
| T005 | Photo without a date | No fabricated date; prompt to enter one or hide the field | **PASS** | E2E S2: status missing, export blocked until date field off, no DateTimeOriginal |
| T006 | Photo with GPS | Coordinates available but hidden by default | **PASS** | E2E S1: hidden before “Reveal”, visible after; `tests/metadata.test.ts` |
| T007 | Manual date correction | Watermark and exported metadata match the entered value | **PASS** | E2E S5: `2023:05:20 09:15:00` re-read from the downloaded file |
| T008 | Mixed JPEG/PNG/HEIC batch | No batch loss; HEIC labelled unsupported | **NOT RUN** | Batch is Phase 3; HEIC rejection is rule-tested only |
| T009 | Invalid date value displayed | Show problem, do not use as valid date | **PARTIAL** | `parseExifDate` + `metadataFromParsed` unit tests pass; no dedicated browser fixture for this state |
| T010 | Malformed EXIF date | Reject and prompt manual input | **PASS** | `tests/exifDate.test.ts`, `tests/metadata.test.ts`; UI shows “unreadable DateTimeOriginal” notice |
| T011 | GPS hidden by default | No coordinates in the initial public UI | **PASS** | E2E S1 (body text check) |
| T012–T015 | 100-photo batch, ordering, duplicates, ZIP grouping | See spec | **NOT RUN** | Out of Phase 1 scope |
| T020 | Settings persistence | Reload keeps template/fields | **NOT RUN** | Not implemented |
| T024 | No photo bytes uploaded | Only local processing | **PASS** | E2E P1: all requests same-origin (no off-origin requests) |

## Additional Phase 1 checks (not in the original numbered list)

| ID | Case | Expected | Status | Evidence |
|---|---|---|---|---|
| P1-01 | EXIF date is not timezone-shifted | Same `YYYY-MM-DD HH:MM:SS` at any process TZ | **PASS** | 62/62 tests in UTC, Asia/Shanghai, America/Los_Angeles |
| P1-02 | Orientation applied exactly once | No double rotation | **PASS** | E2E S1; root cause and fix in FEASIBILITY §5.2 |
| P1-03 | Empty stamp content | No bar, photo dimensions unchanged | **PASS** | E2E S2: exported 1600×1200 |
| P1-04 | Long location/note | Bar grows; no overflow | **PASS** | E2E S1 long-text preview 1200×1707 → export 1200×1789; layout unit tests |
| P1-05 | Date-only EXIF | Date shown; no invented time in EXIF | **PASS** | E2E S6; boilerplate `DateTimeOriginal` absent |
| P1-06 | Exported file re-parsed | Size/date/orientation/GPS re-checked from bytes | **PASS** | E2E S1, S2, S3, S5, S6; `verifyExportedJpeg` |
| P1-07 | Camera/owner metadata not copied | No Make/Model/Serial/Owner/MakerNote | **PASS** | E2E S1; `tests/exifRoundtrip.test.ts` |
| P1-08 | Corrupt file then valid file | App recovers without reload | **PASS** | E2E S4 |
| P1-09 | Import error visible with a photo loaded | Error shown in the compact drop zone | **PASS** | E2E S4 (bug found and fixed) |
| P1-10 | Production build | `tsc --noEmit && vite build` succeeds | **PASS** | `docs/test-results/build.txt` |
| P1-11 | OffsetTimeOriginal | If present, kept semantically; write limitation disclosed | **PASS (read) / NOTE (write)** | Read path unit-tested with a synthetic object; piexifjs 1.0.6 cannot write the tag |
| P1-12 | Single-photo ZIP | Archive downloads, opens, contains the verified JPEG | **PASS** | E2E S1: `memorystamp-2024-06.zip`, one entry, date/orientation/size re-parsed, no GPS |
| P1-13 | ZIP Worker under base path | Worker chunk loads from `/<base>/assets/` | **PASS** | E2E S1: `./assets/zipWorker-*.js` at both root and `/memorystamp/` |
| P1-14 | Subpath deployment | HTML/CSS/JS/favicon/Worker all load under `/memorystamp/` | **PASS** | 43/43 E2E at simulated GitHub Pages subpath; P2 zero HTTP ≥ 400 |
| P1-15 | Root deployment | Same app works at `/` for Cloudflare/custom domain | **PASS** | 43/43 E2E at root |
| P1-16 | GitHub Actions workflow | Push to `main` builds and deploys | **NOT RUN** | Workflow file provided; not executed on GitHub (no remote repo/login) |
| P1-17 | Cloudflare Pages deployment | Static build deploys and serves | **NOT RUN** | `wrangler.toml` provided; no Cloudflare token/account |
| P1-18 | Live-URL acceptance | Online import/EXIF/watermark/JPEG/ZIP verified | **BLOCKED** | No public URL/credentials; command `E2E_BASE_URL=... npm run test:e2e` ready |

## Layer coverage matrix

| Layer | Automated | Notes |
|---|---|---|
| Pure date parsing | Yes | 12 tests, 3 timezones |
| Orientation math | Yes | 6 tests; visual check only for orientation 6 |
| Layout/wrapping | Yes | 8 tests with deterministic fake measurement |
| File rules | Yes | 9 tests |
| Metadata extraction | Yes | 6 tests with synthetic exifr-shaped objects |
| EXIF write/read on real JPEG bytes | Yes | 5 Node tests |
| EXIF stripping before decode | Yes | 6 Node tests |
| ZIP contents/naming | Yes | 2 Node tests |
| Browser decode + canvas + ZIP + download | Yes | 43 Chromium checks at root and at `/memorystamp/` |
| Safari / Firefox / mobile | **No** | See FEASIBILITY §7.2 |
| Live GitHub Pages / Cloudflare Pages | **No** | Credentials unavailable; see FEASIBILITY §6.5 |
| HEIC pixels, 50 MB photos, 100-photo batch | **No** | Later phases |
