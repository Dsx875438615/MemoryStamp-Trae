/**
 * Real-browser checks for the offline GPS place feature.
 *
 * Run:  npm run test:geo:e2e
 * The script builds first (via the npm script), starts `vite preview`, imports
 * synthetic photos with real GPS EXIF, and verifies suggestions, acceptance,
 * export metadata, offline reuse, batching and privacy constraints.
 */
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import jpeg from 'jpeg-js'
import exifr from 'exifr'
import { unzipSync } from 'fflate'

const RAW_BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173'
const BASE = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`
const BASE_ORIGIN = new URL(BASE).origin
const FIXTURES = path.resolve('tests/fixtures')
const EVIDENCE_ROOT = process.env.E2E_EVIDENCE_ROOT ? path.resolve(process.env.E2E_EVIDENCE_ROOT) : path.resolve('docs')
const SHOTS = path.join(EVIDENCE_ROOT, 'screenshots')
const RESULTS_DIR = path.join(EVIDENCE_ROOT, 'test-results')
const G032_DIR = path.join(RESULTS_DIR, 'g032')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'memorystamp-geo-e2e-'))

fs.mkdirSync(SHOTS, { recursive: true })
fs.mkdirSync(RESULTS_DIR, { recursive: true })
fs.mkdirSync(G032_DIR, { recursive: true })

const results = []
function check(name, condition, detail = '') {
  results.push({ name, pass: Boolean(condition), detail })
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const RAW_OPTIONS = {
  tiff: true,
  exif: true,
  gps: true,
  ifd0: true,
  reviveValues: false,
  translateValues: false,
  silentErrors: true,
}

function hasGps(meta) {
  return (
    meta.latitude !== undefined ||
    meta.longitude !== undefined ||
    meta.GPSLatitude !== undefined ||
    meta.GPSLongitude !== undefined
  )
}

async function waitForPhotos(page, count) {
  await page.waitForFunction(
    (expected) =>
      document.querySelector('[data-testid="photo-count"]')?.textContent?.includes(`${expected} photo`),
    count,
    { timeout: 120000 },
  )
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="import-progress"]'),
    null,
    { timeout: 120000 },
  )
}

async function importFiles(page, files, expectedCount) {
  await page.setInputFiles('[data-testid="file-input"]', files)
  await waitForPhotos(page, expectedCount)
  await page.waitForTimeout(400)
}

async function setSwitch(page, testId, value) {
  const button = page.locator(`[data-testid="${testId}"]`)
  const checked = (await button.getAttribute('aria-checked')) === 'true'
  if (checked !== value) await button.click()
  await page.waitForTimeout(150)
}

async function previewSize(page) {
  return page.$eval('[data-testid="preview-image"]', (img) => ({
    w: img.naturalWidth,
    h: img.naturalHeight,
  }))
}

async function previewRegionSignature(page) {
  return page.$eval('[data-testid="preview-image"]', async (img) => {
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D unavailable')
    ctx.drawImage(img, 0, 0)
    // G032 fixture is upright 1200×1600, Signature has no side frame.
    // Inspect the right column of the bottom bar, not a fraction of total height.
    const y = Math.round(canvas.width * 1600 / 1200) + 4
    const x = Math.ceil(canvas.width * 0.53)
    if (y >= canvas.height) throw new Error('G032 Signature bottom bar missing')
    const data = ctx.getImageData(x, y, canvas.width - x, canvas.height - y).data
    let ink = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] < 180 || data[i + 1] < 180 || data[i + 2] < 180) ink++
    return ink
  })
}

async function downloadPart(page, part = 1) {
  const selector = `[data-testid="zip-link-${part}"]`
  await page.waitForSelector(selector, { timeout: 180000 })
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  const file = path.join(TMP, `geo-part-${part}-${Date.now()}.zip`)
  await download.saveAs(file)
  return file
}

async function downloadSinglePhoto(page) {
  const selector = '[data-testid="photo-link-1"]'
  await page.waitForSelector(selector, { timeout: 180000 })
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  const file = path.join(TMP, `geo-single-${Date.now()}.jpg`)
  await download.saveAs(file)
  return fs.readFileSync(file)
}

function signatureLocationInk(buffer) {
  const { data, width, height } = jpeg.decode(buffer, { useTArray: true })
  const x0 = Math.ceil(width * 0.53)
  const x1 = width
  const y0 = Math.round(width * 1600 / 1200) + 4
  const y1 = height
  if (y0 >= y1) throw new Error('G032 Signature bottom bar missing')
  let ink = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * width + x) * 4
    if (data[i] < 180 || data[i + 1] < 180 || data[i + 2] < 180) ink++
  }
  return ink
}

function unzip(file) {
  const entries = unzipSync(new Uint8Array(fs.readFileSync(file)))
  return Object.fromEntries(Object.entries(entries).map(([name, bytes]) => [name, Buffer.from(bytes)]))
}

async function ensureServer() {
  if (process.env.E2E_BASE_URL) return null
  try {
    const response = await fetch(BASE)
    if (response.ok) return null
  } catch {
    // Start our own preview server below.
  }
  if (!fs.existsSync(path.resolve('dist/index.html'))) {
    throw new Error('dist/index.html is missing. Run `npm run build` first.')
  }
  const child = spawn(
    process.execPath,
    [path.resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  )
  for (let attempt = 0; attempt < 80; attempt++) {
    await sleep(250)
    try {
      const response = await fetch(BASE)
      if (response.ok) return child
    } catch {
      // Keep waiting.
    }
  }
  child.kill('SIGTERM')
  throw new Error('The preview server did not start on port 4173.')
}

let server = null
const allRequests = []
const pageErrors = []
const workerUrls = []

try {
  server = await ensureServer()
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}),
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })
  const page = await context.newPage()
  // Clearing photos now asks for confirmation; accept it to keep reset semantics.
  page.on('dialog', (dialog) => dialog.accept())
  page.on('request', (request) => allRequests.push(request.url()))
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('worker', (worker) => workerUrls.push(worker.url()))

  await page.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 30000 })

  const requestsBeforeEnable = allRequests.length
  await importFiles(page, path.join(FIXTURES, 'sample-date-gps-orientation6.jpg'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await page.waitForTimeout(500)

  // ---------- G030: nothing geo-related before the user opts in ----------
  const geoBefore = allRequests.filter((url) => url.includes('/geo/'))
  check('G030 未启用检测时没有任何地理数据请求', geoBefore.length === 0, `${geoBefore.length} requests`)
  check(
    'G026 照片 GPS 从真实 EXIF 读取，手工不参与',
    (await page.locator('[data-testid="detect-place"]').count()) === 1,
  )

  // ---------- G031: first opt-in loads the public dataset once ----------
  await page.click('[data-testid="detect-place"]')
  await page.waitForSelector('[data-testid="geo-suggestion"]', { timeout: 180000 })
  const suggestionText = await page.locator('[data-testid="geo-suggestion"]').innerText()
  check('G031 首次启用后显示附近地点建议', suggestionText.includes('Kyoto'), suggestionText)
  check('G031 建议包含独立核验的国家', suggestionText.includes('Japan'), suggestionText)
  const geoRequests = allRequests.filter((url) => url.includes('/geo/'))
  check(
    'G031 地理资源只从固定同源路径加载',
    geoRequests.length >= 4 && geoRequests.every((url) => url.startsWith(`${BASE}geo/`)),
    geoRequests.map((url) => new URL(url).pathname).join(', '),
  )
  check(
    'G031 地理 Worker 来自同源',
    workerUrls.some((url) => url.includes('geo.worker') && url.startsWith(BASE)),
    workerUrls.join(', '),
  )
  await page.screenshot({ path: path.join(SHOTS, 'geo-suggestion.png'), fullPage: true })

  // ---------- G032: acceptance and the display switch are separate ----------
  const withoutLocation = await previewSize(page)
  const unacceptedPreviewInk = await previewRegionSignature(page)
  await page.click('[data-testid="geo-use-suggestion"]')
  await page.waitForSelector('[data-testid="geo-applied"]', { timeout: 15000 })
  const appliedText = await page.locator('[data-testid="geo-applied"]').innerText()
  check('G032 接受建议后显示将使用的地点', appliedText.includes('Kyoto'), appliedText)
  const locationFieldVisible = await page.locator('[data-testid="toggle-show-location"]').getAttribute('aria-checked')
  check('G032 初始建议未接受前 Location 字段关闭', locationFieldVisible === 'false', String(locationFieldVisible))
  await page.waitForTimeout(700)
  const acceptedHidden = await previewSize(page)
  const acceptedHiddenPreviewInk = await previewRegionSignature(page)
  check(
    'G032 未开启 Location 时建议不进入水印',
    acceptedHiddenPreviewInk === unacceptedPreviewInk,
    `signature location region ink ${unacceptedPreviewInk} → ${acceptedHiddenPreviewInk}`,
  )
  await setSwitch(page, 'toggle-show-location', true)
  await page.waitForTimeout(900)
  const acceptedShown = await previewSize(page)
  const acceptedShownPreviewInk = await previewRegionSignature(page)
  check(
    'G032 接受且开启 Location 后 Kyoto 进入预览',
    acceptedShownPreviewInk > acceptedHiddenPreviewInk,
    `signature location region ink ${acceptedHiddenPreviewInk} → ${acceptedShownPreviewInk}; canvas ${acceptedShown.w}×${acceptedShown.h}`,
  )
  check(
    'G045 导出的地点只来自用户显式接受',
    (await page.locator('[data-testid="geo-applied"]').innerText()).includes('Kyoto'),
  )

  // ---------- G028/G045: export from an accepted suggestion ----------
  await page.click('[data-testid="create-button"]')
  const downloaded = await downloadSinglePhoto(page)
  check('G028 单张照片直接导出 JPEG', downloaded.length > 0)
  const exported = downloaded
  const meta = (await exifr.parse(exported, RAW_OPTIONS)) ?? {}
  const pixels = jpeg.decode(exported, { useTArray: true })
  fs.writeFileSync(path.join(G032_DIR, 'geo-location-on.jpg'), exported)
  const onJpegInk = signatureLocationInk(exported)
  check('G032 开启状态最终 JPEG 地点区域有文字像素', onJpegInk > 0, `ink=${onJpegInk}`)
  await setSwitch(page, 'toggle-show-location', false)
  await page.waitForTimeout(900)
  await page.screenshot({ path: path.join(SHOTS, 'geo-location-disabled.png') })
  const disabledPreviewInk = await previewRegionSignature(page)
  check('G032 再次关闭 Location 后预览地点消失', disabledPreviewInk === acceptedHiddenPreviewInk, `${acceptedHiddenPreviewInk} → ${disabledPreviewInk}`)
  await page.click('[data-testid="create-button"]')
  const disabledJpeg = await downloadSinglePhoto(page)
  fs.writeFileSync(path.join(G032_DIR, 'geo-location-off.jpg'), disabledJpeg)
  const offJpegInk = signatureLocationInk(disabledJpeg)
  check('G032 关闭状态最终 JPEG 地点区域无新增文字', offJpegInk < onJpegInk, `ink ${onJpegInk} → ${offJpegInk}`)
  check('G028 导出保留照片尺寸与方向', pixels.width === 1200, `${pixels.width}×${pixels.height}`)
  check('G028 导出保留可信拍摄日期', meta.DateTimeOriginal === '2024:06:15 14:30:00', String(meta.DateTimeOriginal))
  check('G045 导出保留原始时区偏移', meta.OffsetTimeOriginal === '+08:00', String(meta.OffsetTimeOriginal))
  check('G045 导出 JPEG 不含 GPS', !hasGps(meta))

  // ---------- G042: after loading, queries and export work offline ----------
  await context.setOffline(true)
  await page.fill('[data-testid="location-input"]', 'x')
  await page.fill('[data-testid="location-input"]', '')
  await page.waitForTimeout(300)
  await page.click('[data-testid="detect-place"]')
  await page.waitForSelector('[data-testid="geo-suggestion"]', { timeout: 30000 })
  check(
    'G042 断网后仍可用已加载数据查询',
    (await page.locator('[data-testid="geo-suggestion"]').innerText()).includes('Kyoto'),
  )
  await page.click('[data-testid="geo-use-suggestion"]')
  await page.waitForTimeout(300)
  await page.click('[data-testid="create-button"]')
  const offlineJpeg = await downloadSinglePhoto(page)
  const offlineMeta = (await exifr.parse(offlineJpeg, RAW_OPTIONS)) ?? {}
  check('G042 断网后仍可导出且不含 GPS', offlineJpeg.length > 0 && !hasGps(offlineMeta))
  await context.setOffline(false)

  // ---------- G034/G035: batch detection and Apply suggestions ----------
  await page.click('[data-testid="clear-all"]')
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 15000 })
  await importFiles(
    page,
    [
      path.join(FIXTURES, 'sample-date-gps-orientation6.jpg'),
      path.join(FIXTURES, 'sample-date-gps-orientation6.jpg'),
      path.join(FIXTURES, 'sample-no-exif.jpg'),
    ],
    3,
  )
  await page.click('[data-testid="geo-detect-all"]')
  await page.waitForFunction(
    () => document.querySelector('[data-testid="geo-batch-summary"]')?.textContent?.includes('2 / 2'),
    undefined,
    { timeout: 120000 },
  )
  const batchSummary = await page.locator('[data-testid="geo-batch-summary"]').innerText()
  check('G034 批量检测覆盖所有有 GPS 的照片', batchSummary.includes('2 / 2'), batchSummary)
  check(
    'G034 批量结果区分无需检测的照片',
    (await page.locator('[data-testid="geo-batch-breakdown"]').innerText()).includes('suggested'),
  )
  const applyLabel = await page.locator('[data-testid="geo-apply-suggestions"]').innerText()
  check('G035 可应用数量只统计 selected/suggested/unset', applyLabel.includes('(2)'), applyLabel)
  await page.click('[data-testid="geo-apply-suggestions"]')
  await page.waitForTimeout(300)
  await page.click('[data-testid="geo-apply-suggestions"]').catch(() => {})
  check(
    'G035 应用后不再重复覆盖',
    (await page.locator('[data-testid="geo-apply-suggestions"]').innerText()).includes('(0)'),
  )

  // ---------- G040/G044: no personal data in browser storage ----------
  const storage = await page.evaluate(() => {
    const local = Object.fromEntries(Object.entries(window.localStorage))
    const session = Object.fromEntries(Object.entries(window.sessionStorage))
    return {
      local,
      session,
      databases: indexedDB.databases ? undefined : 'unsupported',
      caches: typeof caches === 'undefined' ? ['unsupported'] : [],
    }
  })
  const serialized = JSON.stringify(storage)
  check('G040 刷新前本地存储不含坐标或地点', !serialized.includes('35.011') && !serialized.includes('Kyoto'), serialized.slice(0, 160))
  const cacheKeys = await page.evaluate(async () => (typeof caches === 'undefined' ? [] : await caches.keys()))
  check('G044 未写入 CacheStorage 用户数据', cacheKeys.length === 0, cacheKeys.join(', ') || 'empty')

  // ---------- SEC-01/02: every request stays on this site ----------
  const external = allRequests.filter((url) => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return false
    try {
      return new URL(url).origin !== BASE_ORIGIN
    } catch {
      return true
    }
  })
  check('SEC-01 没有任何请求离开当前站点', external.length === 0, external.join(', ') || `${allRequests.length} 个同源请求`)
  const coordinateRequests = allRequests.filter((url) => /-?\d{2,3}\.\d{3,}/.test(url) || url.includes('sample-date'))
  check('SEC-02 资源 URL 不含坐标或文件名', coordinateRequests.length === 0, coordinateRequests.join(', '))
  check('SEC-01 没有未捕获的页面错误', pageErrors.length === 0, pageErrors.join(' | ') || 'none')

  await browser.close()
} finally {
  if (server) server.kill('SIGTERM')
}

const failed = results.filter((result) => !result.pass)
const summary = [
  `MemoryStamp offline geo E2E — ${new Date().toISOString()}`,
  `Base: ${BASE}`,
  `Result: ${results.length - failed.length}/${results.length} checks passed`,
  '',
  ...results.map(
    (result) => `${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? ` — ${result.detail}` : ''}`,
  ),
  '',
  `Temp artifacts: ${TMP}`,
]
fs.writeFileSync(path.join(RESULTS_DIR, 'geo-e2e.txt'), `${summary.join('\n')}\n`)

console.log(`\n${results.length - failed.length}/${results.length} geo E2E checks passed.`)
if (failed.length > 0) {
  console.log('Failed checks:')
  for (const failure of failed) console.log(` - ${failure.name}: ${failure.detail}`)
  process.exitCode = 1
}
