/**
 * Real-browser end-to-end check for the Phase 1 single-photo loop.
 * Run against `npm run preview` on port 4173:
 *   node tests/e2e/single-photo.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import jpeg from 'jpeg-js'
import exifr from 'exifr'
import { unzipSync } from 'fflate'

const RAW_BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173'
const BASE = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`
const BASE_ORIGIN = new URL(BASE).origin
const FIXTURES = path.resolve('tests/fixtures')
const SHOTS = path.resolve('docs/screenshots')
const TMP = fs.mkdtempSync('/tmp/memorystamp-e2e-')

fs.mkdirSync(SHOTS, { recursive: true })

const results = []
function check(name, condition, detail = '') {
  results.push({ name, pass: Boolean(condition), detail })
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const RAW_OPTIONS = {
  tiff: true,
  exif: true,
  gps: true,
  reviveValues: false,
  translateValues: false,
  silentErrors: true,
}

async function parseJpeg(filePath) {
  const bytes = fs.readFileSync(filePath)
  const meta = await exifr.parse(bytes, RAW_OPTIONS)
  const pixels = jpeg.decode(bytes, { useTArray: true })
  return { meta: meta ?? {}, pixels }
}

async function loadPhoto(page, fileName) {
  await page.setInputFiles('[data-testid="file-input"]', path.join(FIXTURES, fileName))
  await page.waitForSelector('[data-testid="raw-datetime"], [data-testid="exif-status"]')
  await page.waitForTimeout(500)
}

async function exportAndSave(page, savePath) {
  const downloadPromise = page.waitForEvent('download', { timeout: 60000 })
  await page.click('[data-testid="export-button"]')
  const download = await downloadPromise
  await download.saveAs(savePath)
  await page.waitForSelector('[data-testid="verification-report"]', { timeout: 60000 })
  return page.textContent('[data-testid="verification-report"]')
}

function cornerPixel(decoded, x, y) {
  const { data, width } = decoded
  const index = (width * y + x) * 4
  return [data[index], data[index + 1], data[index + 2]]
}

function bottomLeftPixel(decoded) {
  return cornerPixel(decoded, 1, decoded.height - 2)
}

function topLeftPixel(decoded) {
  return cornerPixel(decoded, 1, 1)
}

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true })
const page = await context.newPage()

const requests = []
const workerUrls = []
const badResponses = []
page.on('request', (request) => requests.push(request.url()))
page.on('worker', (worker) => workerUrls.push(worker.url()))
page.on('response', (response) => {
  if (response.url().startsWith(BASE) && response.status() >= 400) {
    badResponses.push(`${response.status()} ${response.url()}`)
  }
})
page.on('console', (message) => {
  if (message.type() === 'error') console.log('BROWSER CONSOLE ERROR:', message.text())
})

await page.goto(BASE, { waitUntil: 'networkidle' })

// ---------- Scenario 1: full EXIF, GPS, orientation 6 ----------
await loadPhoto(page, 'sample-date-gps-orientation6.jpg')
check('S1 status is EXIF date valid', (await page.textContent('[data-testid="exif-status"]')).includes('valid'))
check(
  'S1 raw DateTimeOriginal displayed unchanged',
  (await page.textContent('[data-testid="raw-datetime"]')) === '2024:06:15 14:30:00',
)
check(
  'S1 raw decoded pixels are 1600x1200',
  (await page.textContent('[data-testid="decoded-size"]')).includes('1600 × 1200'),
)

await page.waitForSelector('[data-testid="stamped-preview"]')
// GPS must not be visible until the reader explicitly reveals it.
const bodyBeforeReveal = await page.textContent('body')
check(
  'S1 GPS coordinates are hidden by default',
  bodyBeforeReveal.includes('Present (hidden by default)') && !bodyBeforeReveal.includes('35.011600'),
)
await page.getByRole('button', { name: 'Reveal' }).click()
const bodyAfterReveal = await page.textContent('body')
check('S1 GPS can be revealed on demand', bodyAfterReveal.includes('35.011600'))
const previewDims = await page.$eval('[data-testid="stamped-preview"]', (img) => ({
  w: img.naturalWidth,
  h: img.naturalHeight,
}))
check(
  'S1 preview is upright (1200 wide, bar added below 1600 photo)',
  previewDims.w === 1200 && previewDims.h > 1600,
  `${previewDims.w}x${previewDims.h}`,
)

// Long text must not break the layout or crash the renderer.
await page.check('[data-testid="toggle-show-location"]')
await page.check('[data-testid="toggle-show-note"]')
await page.fill('input[placeholder="e.g. Kyoto, Japan"]', 'Kyoto, Japan — a very long location label for wrapping')
await page.fill('input[placeholder="e.g. First trip to the sea"]', 'A long note that should wrap over multiple lines inside the information bar without overflow')
await page.waitForTimeout(600)
const longDims = await page.$eval('[data-testid="stamped-preview"]', (img) => ({
  w: img.naturalWidth,
  h: img.naturalHeight,
}))
check('S1 long text grows the bar instead of overflowing', longDims.h > previewDims.h, `${longDims.h}px bar area`)
await page.screenshot({ path: path.join(SHOTS, 'phase1-editor.png'), fullPage: true })

const reportText1 = await exportAndSave(page, path.join(TMP, 'scenario1.jpg'))
check('S1 in-app verification reports no failure', !reportText1.includes('failed'), reportText1.slice(0, 80))
const exported1 = await parseJpeg(path.join(TMP, 'scenario1.jpg'))
const bar1 = exported1.pixels.height - 1600
check(
  'S1 exported pixels are 1200 wide with a bottom bar',
  exported1.pixels.width === 1200 && bar1 > 0,
  `${exported1.pixels.width}x${exported1.pixels.height}, bar ${bar1}px`,
)
check('S1 DateTimeOriginal preserved exactly', exported1.meta.DateTimeOriginal === '2024:06:15 14:30:00')
check('S1 exported Orientation is 1', exported1.meta.Orientation === 1)
check(
  'S1 export has no GPS tags',
  exported1.meta.latitude === undefined &&
    exported1.meta.longitude === undefined &&
    exported1.meta.GPSLatitude === undefined,
)
check(
  'S1 export has no camera/owner metadata',
  exported1.meta.Make === undefined &&
    exported1.meta.Model === undefined &&
    exported1.meta.BodySerialNumber === undefined,
)
const corner = bottomLeftPixel(exported1.pixels)
check(
  'S1 bar background is actually painted',
  corner.every((value) => value > 245),
  `corner rgb(${corner.join(',')})`,
)
await page.screenshot({ path: path.join(SHOTS, 'phase1-verified.png'), fullPage: true })

// ZIP download: a real archive is produced by a Worker and inspected in Node.
const zipDownloadPromise = page.waitForEvent('download', { timeout: 60000 })
await page.click('[data-testid="download-zip-button"]')
const zipDownload = await zipDownloadPromise
const zipPath = path.join(TMP, 'scenario1.zip')
await zipDownload.saveAs(zipPath)
check(
  'S1 ZIP filename is grouped by capture month',
  zipDownload.suggestedFilename() === 'memorystamp-2024-06.zip',
  zipDownload.suggestedFilename(),
)
const zipEntries = unzipSync(new Uint8Array(fs.readFileSync(zipPath)))
const zipNames = Object.keys(zipEntries)
check(
  'S1 ZIP contains exactly the stamped JPEG',
  zipNames.length === 1 && zipNames[0].endsWith('_memorystamp.jpg'),
  zipNames.join(', '),
)
const zippedJpeg = Buffer.from(zipEntries[zipNames[0]] ?? [])
const zippedMeta = (await exifr.parse(zippedJpeg, RAW_OPTIONS)) ?? {}
const zippedPixels = jpeg.decode(zippedJpeg, { useTArray: true })
check(
  'S1 JPEG inside the ZIP keeps date, orientation and dimensions',
  zippedMeta.DateTimeOriginal === '2024:06:15 14:30:00' &&
    zippedMeta.Orientation === 1 &&
    zippedPixels.width === 1200 &&
    zippedPixels.height > 1600,
  `${zippedPixels.width}x${zippedPixels.height}`,
)
check(
  'S1 JPEG inside the ZIP has no GPS',
  zippedMeta.latitude === undefined && zippedMeta.longitude === undefined,
)
check(
  'S1 ZIP compression runs in a Web Worker loaded from the configured base',
  workerUrls.length > 0 && workerUrls.every((url) => url.startsWith(BASE)),
  workerUrls.map((url) => url.replace(BASE, './')).join(', ') || 'no worker',
)

// ---------- Scenario 2: no EXIF at all ----------
await loadPhoto(page, 'sample-no-exif.jpg')
check('S2 reports a missing date', (await page.textContent('[data-testid="exif-status"]')).includes('missing'))
check('S2 export is blocked while the date field has no date', await page.isDisabled('[data-testid="export-button"]'))
const warningText = await page.textContent('body')
check('S2 explains modified time is not used', warningText.includes('file modified time is not used'))

await page.uncheck('[data-testid="toggle-show-date"]')
await page.waitForTimeout(300)
check('S2 export becomes available after hiding the date', !(await page.isDisabled('[data-testid="export-button"]')))
const reportText2 = await exportAndSave(page, path.join(TMP, 'scenario2.jpg'))
check('S2 verification has no failure', !reportText2.includes('failed'))
const exported2 = await parseJpeg(path.join(TMP, 'scenario2.jpg'))
check('S2 no DateTimeOriginal was fabricated', exported2.meta.DateTimeOriginal === undefined)
check('S2 exported Orientation is 1', exported2.meta.Orientation === 1)
check(
  'S2 empty content adds no bar (photo pixels unchanged)',
  exported2.pixels.width === 1600 && exported2.pixels.height === 1200,
  `${exported2.pixels.width}x${exported2.pixels.height}`,
)

// ---------- Scenario 3: transparent PNG ----------
await loadPhoto(page, 'sample-transparent.png')
check('S3 PNG is accepted', (await page.textContent('[data-testid="exif-status"]')).includes('missing'))
await page.uncheck('[data-testid="toggle-show-date"]')
await page.fill('input[placeholder="e.g. Kyoto, Japan"]', 'Test location')
await page.waitForTimeout(400)
const reportText3 = await exportAndSave(page, path.join(TMP, 'scenario3.jpg'))
check('S3 verification has no failure', !reportText3.includes('failed'))
const exported3 = await parseJpeg(path.join(TMP, 'scenario3.jpg'))
check('S3 exported pixels are 900 wide with a bar', exported3.pixels.width === 900 && exported3.pixels.height > 700)
const corner3 = bottomLeftPixel(exported3.pixels)
check('S3 bar background is painted', corner3.every((value) => value > 245), `rgb(${corner3.join(',')})`)
const transparentCorner = topLeftPixel(exported3.pixels)
check(
  'S3 transparent PNG area flattened to white',
  transparentCorner.every((value) => value > 245),
  `rgb(${transparentCorner.join(',')})`,
)

// ---------- Scenario 4: corrupted file, then recovery ----------
await page.setInputFiles('[data-testid="file-input"]', path.join(FIXTURES, 'sample-corrupt.jpg'))
const corruptErrorShown = await page
  .waitForFunction(() => document.body.innerText.includes('could not be decoded'), null, { timeout: 8000 })
  .then(() => true)
  .catch(() => false)
const bodyAfterCorrupt = await page.textContent('body')
check(
  'S4 corrupted file produces a readable error',
  corruptErrorShown || bodyAfterCorrupt.includes('could not be decoded'),
)
await loadPhoto(page, 'sample-date-gps-orientation6.jpg')
check(
  'S4 a valid photo still loads after the error',
  (await page.textContent('[data-testid="exif-status"]')).includes('valid'),
)

// ---------- Scenario 5: manual date override ----------
if (!(await page.isChecked('[data-testid="toggle-show-date"]'))) {
  await page.check('[data-testid="toggle-show-date"]')
}
await page.fill('#manual-date', '2023-05-20')
await page.fill('#manual-time', '09:15')
await page.waitForTimeout(500)
const reportText5 = await exportAndSave(page, path.join(TMP, 'scenario5.jpg'))
check('S5 verification has no failure', !reportText5.includes('failed'))
const exported5 = await parseJpeg(path.join(TMP, 'scenario5.jpg'))
check(
  'S5 manual date/time is written to EXIF',
  exported5.meta.DateTimeOriginal === '2023:05:20 09:15:00',
  String(exported5.meta.DateTimeOriginal),
)

// ---------- Scenario 6: date-only EXIF ----------
if (!(await page.isChecked('[data-testid="toggle-show-date"]'))) {
  await page.check('[data-testid="toggle-show-date"]')
}
await loadPhoto(page, 'sample-date-only.jpg')
const dateOnlyBody = await page.textContent('body')
check('S6 date-only photo is accepted', (await page.textContent('[data-testid="exif-status"]')).includes('valid'))
check('S6 warns that no time will be written', dateOnlyBody.includes('no shooting time will be written'))
const reportText6 = await exportAndSave(page, path.join(TMP, 'scenario6.jpg'))
check('S6 verification has no failure', !reportText6.includes('failed'))
const exported6 = await parseJpeg(path.join(TMP, 'scenario6.jpg'))
check('S6 no invented shooting time', exported6.meta.DateTimeOriginal === undefined)
check('S6 image has a bar with the date', exported6.pixels.height > 1200)

// ---------- Privacy: no off-origin requests ----------
const external = requests.filter((url) => {
  if (url.startsWith('data:') || url.startsWith('blob:')) return false
  try {
    return new URL(url).origin !== BASE_ORIGIN
  } catch {
    return true
  }
})
check('P1 no requests leave the local origin', external.length === 0, external.join(', ') || `${requests.length} local requests`)

check(
  'P2 every asset under the base path loads without an HTTP error',
  badResponses.length === 0,
  badResponses.join(', ') || 'HTML/CSS/JS/favicon/worker all loaded',
)

await browser.close()

const failed = results.filter((result) => !result.pass)
console.log(`\n${results.length - failed.length}/${results.length} E2E checks passed.`)
if (failed.length > 0) {
  console.log('FAILED CHECKS:')
  for (const failure of failed) console.log(` - ${failure.name}: ${failure.detail}`)
  process.exit(1)
}
console.log('All E2E checks passed. Artifacts:', TMP, 'Screenshots:', SHOTS)
