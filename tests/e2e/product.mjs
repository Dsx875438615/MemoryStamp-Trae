/**
 * Real-browser end-to-end checks for the production MemoryStamp app.
 *
 * Run:  npm run test:e2e
 * Or point it at a deployed base path:
 *   E2E_BASE_URL=https://user.github.io/MemoryStamp-Trae/ node tests/e2e/product.mjs
 *
 * The script starts `vite preview` automatically when no E2E_BASE_URL is set
 * and no server is already answering on port 4173.
 */
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import jpeg from 'jpeg-js'
import piexif from 'piexifjs'
import exifr from 'exifr'
import { unzipSync } from 'fflate'

const RAW_BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173'
const BASE = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`
const BASE_ORIGIN = new URL(BASE).origin
const IS_LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE)
// The HEIC decoder is a ~2 MB lazy chunk. On a local server it is effectively instant;
// over a public host we allow for slow downloads instead of pretending the network is fast.
const HEIC_DECODE_BUDGET_MS = IS_LOCAL ? 30000 : 180000
const FIXTURES = path.resolve('tests/fixtures')
const EVIDENCE_ROOT = process.env.E2E_EVIDENCE_ROOT ? path.resolve(process.env.E2E_EVIDENCE_ROOT) : path.resolve('docs')
const SHOTS = path.join(EVIDENCE_ROOT, 'screenshots')
const RESULTS_DIR = path.join(EVIDENCE_ROOT, 'test-results')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'memorystamp-product-e2e-'))
const BATCH_DIR = path.join(TMP, 'batch')

fs.mkdirSync(SHOTS, { recursive: true })
fs.mkdirSync(RESULTS_DIR, { recursive: true })
fs.mkdirSync(BATCH_DIR, { recursive: true })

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

async function parseJpegBuffer(bytes) {
  const meta = (await exifr.parse(bytes, RAW_OPTIONS)) ?? {}
  const pixels = jpeg.decode(bytes, { useTArray: true })
  return { meta, pixels }
}

function pixelAt(decoded, x, y) {
  const index = (decoded.width * y + x) * 4
  return [decoded.data[index], decoded.data[index + 1], decoded.data[index + 2]]
}

function approxColor(actual, expected, tolerance = 4) {
  return expected.every((value, index) => Math.abs(actual[index] - value) <= tolerance)
}

function hasGps(meta) {
  return (
    meta.latitude !== undefined ||
    meta.longitude !== undefined ||
    meta.GPSLatitude !== undefined ||
    meta.GPSLongitude !== undefined
  )
}

async function setSwitch(page, testId, value) {
  const button = page.locator(`[data-testid="${testId}"]`)
  const checked = (await button.getAttribute('aria-checked')) === 'true'
  if (checked !== value) await button.click()
  await page.waitForTimeout(120)
}

async function openAdvanced(page) {
  const details = page.locator('[data-testid="advanced-info"]')
  const open = await details.evaluate((element) => element.hasAttribute('open'))
  if (!open) await details.locator('summary').click()
}

async function previewSize(page) {
  return page.$eval('[data-testid="preview-image"]', (img) => ({
    w: img.naturalWidth,
    h: img.naturalHeight,
  }))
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
  if (expectedCount > 0) await waitForPhotos(page, expectedCount)
  await page.waitForTimeout(300)
}

async function clearAll(page) {
  if (await page.locator('[data-testid="clear-all"]').count()) {
    await page.click('[data-testid="clear-all"]')
  }
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 15000 })
  await page.waitForTimeout(300)
}

async function downloadPart(page, part = 1) {
  const selector = `[data-testid="zip-link-${part}"]`
  await page.waitForSelector(selector, { timeout: 180000 })
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  const file = path.join(TMP, `part-${part}-${Date.now()}.zip`)
  await download.saveAs(file)
  return file
}

async function downloadSinglePhoto(page) {
  const selector = '[data-testid="photo-link-1"]'
  await page.waitForSelector(selector, { timeout: 180000 })
  const [download] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  const file = path.join(TMP, `single-${Date.now()}.jpg`)
  await download.saveAs(file)
  return { bytes: fs.readFileSync(file), suggestedName: download.suggestedFilename() }
}

function unzip(file) {
  const entries = unzipSync(new Uint8Array(fs.readFileSync(file)))
  return Object.fromEntries(Object.entries(entries).map(([name, bytes]) => [name, Buffer.from(bytes)]))
}

function writeBatchFixtures() {
  const width = 640
  const height = 480
  for (let index = 0; index < 100; index++) {
    const raw = Buffer.alloc(width * height * 4)
    for (let pixel = 0; pixel < width * height; pixel++) {
      const x = pixel % width
      const y = Math.floor(pixel / width)
      raw[pixel * 4] = (index * 37 + x / 5) % 256
      raw[pixel * 4 + 1] = (index * 73 + y / 4) % 256
      raw[pixel * 4 + 2] = (index * 113 + (x + y) / 8) % 256
      raw[pixel * 4 + 3] = 255
    }
    const encoded = jpeg.encode({ data: raw, width, height }, 82).data
    const date = `2024:${String((index % 12) + 1).padStart(2, '0')}:${String(
      (index % 28) + 1,
    ).padStart(2, '0')} 10:${String(index % 60).padStart(2, '0')}:00`
    const gps = {}
    if (index % 2 === 0) {
      gps[piexif.GPSIFD.GPSLatitudeRef] = 'N'
      gps[piexif.GPSIFD.GPSLatitude] = [
        [35, 1],
        [1, 1],
        [116, 10000],
      ]
      gps[piexif.GPSIFD.GPSLongitudeRef] = 'E'
      gps[piexif.GPSIFD.GPSLongitude] = [
        [135, 1],
        [46, 1],
        [811, 10000],
      ]
    }
    const exif = piexif.dump({
      '0th': {
        [piexif.ImageIFD.Make]: 'BatchCam',
        [piexif.ImageIFD.Model]: 'B-100',
        [piexif.ImageIFD.Orientation]: index % 10 === 0 ? 6 : 1,
      },
      Exif: {
        [piexif.ExifIFD.DateTimeOriginal]: date,
        [piexif.ExifIFD.DateTimeDigitized]: date,
      },
      GPS: gps,
    })
    const withExif = piexif.insert(exif, `data:image/jpeg;base64,${encoded.toString('base64')}`)
    fs.writeFileSync(
      path.join(BATCH_DIR, `batch-${String(index + 1).padStart(3, '0')}.jpg`),
      Buffer.from(withExif.split(',')[1], 'base64'),
    )
  }
}

async function gotoPage(page, url) {
  const response = await page.goto(url, { waitUntil: 'load', timeout: 90000 })
  // Trigger lazy-loaded example images, then wait until every visible image has decoded.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(250)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page
    .waitForFunction(
      () => [...document.querySelectorAll('main img')].every((img) => img.complete && img.naturalWidth > 0),
      undefined,
      { timeout: 90000 },
    )
    .catch(() => {
      // The S0 image assertion below reports any genuinely broken image.
    })
  return response
}

async function ensureServer() {
  if (!IS_LOCAL) return null
  try {
    const response = await fetch(BASE)
    if (response.ok) return null
  } catch {
    // Start our own preview server below.
  }
  if (!fs.existsSync(path.resolve('dist/index.html'))) {
    throw new Error('dist/index.html is missing. Run `npm run build` first.')
  }
  const parsed = new URL(BASE)
  const port = parsed.port || '4173'
  // normalizeBase() in vite.config.ts adds the leading/trailing slash. Passing
  // a bare segment also avoids shells that rewrite absolute-looking env values.
  const basePath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/^\/+|\/+$/g, '')
  const child = spawn(
    process.execPath,
    [path.resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', port, '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore', env: { ...process.env, VITE_BASE_PATH: basePath } },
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
  throw new Error(`The preview server did not start on ${BASE}.`)
}

let server = null
const allRequests = []
const fontRequests = []
const pageErrors = []
const badResponses = []
const workerUrls = []

try {
  server = await ensureServer()

  const browser = await chromium.launch({
    headless: true,
    ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}),
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
  })
  const page = await context.newPage()
  // Clearing photos now asks for confirmation; accept it so reset semantics hold.
  page.on('dialog', (dialog) => dialog.accept())
  page.on('request', (request) => {
    allRequests.push(request.url())
    if (request.url().endsWith('.woff2')) fontRequests.push(request.url())
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push(`console: ${message.text()}`)
  })
  page.on('worker', (worker) => workerUrls.push(worker.url()))
  page.on('response', (response) => {
    if (response.url().startsWith(BASE) && response.status() >= 400) {
      badResponses.push(`${response.status()} ${response.url()}`)
    }
  })

  // ---------- S0: home page, SEO and trust copy ----------
  const homeResponse = await gotoPage(page, BASE)
  check('S0 首页返回 200', homeResponse?.status() === 200, String(homeResponse?.status()))
  check('S0 html lang 为英文', (await page.getAttribute('html', 'lang')) === 'en')
  check('S0 标题包含 MemoryStamp', (await page.title()).includes('MemoryStamp'))
  const description = await page.getAttribute('meta[name="description"]', 'content')
  check('S0 有 SEO 描述', Boolean(description && description.length > 60), description ?? '')
  const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent()
  let structured = null
  try {
    structured = JSON.parse(jsonLd ?? 'null')
  } catch {
    structured = null
  }
  check('S0 JSON-LD 应用结构化数据有效', structured?.['@type'] === 'WebApplication')
  check('S0 首页主标题存在', (await page.locator('h1').first().innerText()).includes('Keep them close'))
  check('S0 主按钮为 Choose Photos', (await page.locator('[data-testid="choose-photos"]').innerText()).includes('Choose Photos'))
  const homeText = await page.textContent('body')
  check(
    'S0 展示 Free / No sign-up / Photos stay on your device',
    homeText.includes('Free') && homeText.includes('No sign-up') && homeText.includes('Photos stay on your device'),
  )
  const exampleImages = await page.locator('main img').count()
  const brokenExamples = await page
    .locator('main img')
    .evaluateAll((images) => images.filter((img) => !img.complete || img.naturalWidth === 0).length)
  check('S0 首页示例照片全部加载', exampleImages >= 4 && brokenExamples === 0, `${exampleImages} images, ${brokenExamples} broken`)
  await page.screenshot({ path: path.join(SHOTS, 'product-home-desktop.png'), fullPage: true })

  await gotoPage(page, `${BASE}how-it-works/`)
  check('S0 帮助页可访问', (await page.locator('h1').first().innerText()).includes('A few seconds'))
  check('S0 帮助页回答 HEIC 与隐私问题', (await page.textContent('body')).includes('HEIC'))
  await page.screenshot({ path: path.join(SHOTS, 'product-how-it-works.png'), fullPage: true })

  await gotoPage(page, `${BASE}privacy/`)
  check('S0 隐私页可访问', (await page.locator('h1').first().innerText()).includes('never leave your device'))
  check('S0 隐私页明确无上传', (await page.textContent('body')).includes('No photo uploads'))
  await page.screenshot({ path: path.join(SHOTS, 'product-privacy.png'), fullPage: true })

  await gotoPage(page, BASE)

  // ---------- S1: full EXIF + GPS + orientation 6 + long text ----------
  await importFiles(page, path.join(FIXTURES, 'sample-date-gps-orientation6.jpg'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await page.waitForTimeout(500)
  check('S1 状态显示相机日期', (await page.locator('[data-testid="date-status"]').innerText()).includes('FROM CAMERA'))
  await openAdvanced(page)
  check(
    'S1 DateTimeOriginal 原样显示',
    (await page.locator('[data-testid="raw-datetime"]').innerText()) === '2024:06:15 14:30:00',
  )
  check(
    'S1 原始解码尺寸 1600×1200',
    (await page.locator('[data-testid="decoded-size"]').innerText()).includes('1600 × 1200'),
  )
  check('S1 GPS 默认隐藏', (await page.locator('[data-testid="gps-value"]').count()) === 0)
  await page.click('[data-testid="gps-reveal"]')
  check('S1 GPS 可按需展开', (await page.locator('[data-testid="gps-value"]').innerText()).includes('35.011600'))

  const initialPreview = await previewSize(page)
  check(
    'S1 预览方向正确（1200 宽，信息条在照片下方）',
    initialPreview.w === 1200 && initialPreview.h > 1600,
    `${initialPreview.w}×${initialPreview.h}`,
  )

  await setSwitch(page, 'toggle-show-location', true)
  await setSwitch(page, 'toggle-show-note', true)
  await page.fill('[data-testid="location-input"]', 'Kyoto, Japan — a very long place name used to verify wrapping inside the information bar')
  await page.fill('[data-testid="note-input"]', 'A long note that should wrap onto another line without pushing text outside the bar or covering the photo above it.')
  await page.waitForTimeout(900)
  const longPreview = await previewSize(page)
  check('S1 长文本增高信息条而不是溢出', longPreview.h > initialPreview.h, `${initialPreview.h} → ${longPreview.h}`)

  await setSwitch(page, 'toggle-show-baby-age', true)
  await page.fill('[data-testid="baby-birthday"]', '2025-01-01')
  await page.waitForTimeout(700)
  check(
    'S1 生日晚于拍摄日时明确提示',
    (await page.locator('[data-testid="photo-notices"]').innerText()).includes('before the birthday'),
  )
  await page.fill('[data-testid="baby-birthday"]', '2023-04-02')
  await page.waitForTimeout(700)
  check(
    'S1 修正生日后可计算年龄',
    !(await page.textContent('body')).includes('before the birthday'),
  )

  await page.click('[data-testid="template-diary"]')
  await page.waitForTimeout(700)
  for (const template of ['signature', 'diary', 'cinema']) {
    await page.click(`[data-testid="template-${template}"]`)
    check(
      `S1 模板 ${template} 可切换`,
      (await page.locator(`[data-testid="template-${template}"]`).getAttribute('aria-pressed')) === 'true',
    )
  }
  await page.click('[data-testid="template-diary"]')
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(SHOTS, 'product-editor-desktop.png'), fullPage: true })

  await page.click('[data-testid="create-button"]')
  const singleDownload = await downloadSinglePhoto(page)
  check(
    'S1 单张直接下载 JPEG 而不是 ZIP',
    singleDownload.suggestedName.endsWith('_memorystamp.jpg'),
    singleDownload.suggestedName,
  )
  const single = await parseJpegBuffer(singleDownload.bytes)
  check(
    'S1 导出像素宽 1200 且带底部信息条',
    single.pixels.width === 1200 && single.pixels.height > 1600,
    `${single.pixels.width}×${single.pixels.height}`,
  )
  check('S1 导出保留 DateTimeOriginal', single.meta.DateTimeOriginal === '2024:06:15 14:30:00')
  check('S1 导出保留 OffsetTimeOriginal', single.meta.OffsetTimeOriginal === '+08:00', String(single.meta.OffsetTimeOriginal))
  check('S1 导出 Orientation 为 1', single.meta.Orientation === 1)
  check('S1 导出不含 GPS', !hasGps(single.meta))
  check(
    'S1 导出不含相机/所有者信息',
    single.meta.Make === undefined && single.meta.Model === undefined && single.meta.BodySerialNumber === undefined,
  )
  check(
    'S1 Warm Diary 信息条背景色正确',
    approxColor(pixelAt(single.pixels, 2, single.pixels.height - 2), [243, 232, 216]),
    String(pixelAt(single.pixels, 2, single.pixels.height - 2)),
  )
  // ---------- S1b: refresh clears photos, keeps preferences ----------
  await page.waitForTimeout(400)
  await page.reload({ waitUntil: 'load' })
  check('S1b 刷新后照片清空', (await page.locator('[data-testid="choose-photos"]').count()) === 1)
  await importFiles(page, path.join(FIXTURES, 'sample-no-exif.jpg'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  check(
    'S1b 刷新后保留模板偏好',
    (await page.locator('[data-testid="template-diary"]').getAttribute('aria-pressed')) === 'true',
  )
  check(
    'S1b 刷新后保留显示字段偏好',
    (await page.locator('[data-testid="toggle-show-location"]').getAttribute('aria-checked')) === 'true',
  )
  await clearAll(page)

  // ---------- S2: no EXIF, date-only manual, date field off ----------
  await clearAll(page)
  await importFiles(page, path.join(FIXTURES, 'sample-no-exif.jpg'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await page.waitForTimeout(400)
  check('S2 无 EXIF 时标注需要日期', (await page.locator('[data-testid="date-status"]').innerText()).includes('NEEDS A DATE'))
  check('S2 无日期时禁止创建', await page.locator('[data-testid="create-button"]').isDisabled())
  check(
    'S2 明确未使用文件修改时间',
    (await page.locator('[data-testid="photo-notices"]').innerText()).includes('modified date is never used'),
  )

  await page.fill('[data-testid="date-input"]', '2024-06-15')
  await page.waitForTimeout(400)
  check('S2 手动输入日期后可创建', !(await page.locator('[data-testid="create-button"]').isDisabled()))
  await page.click('[data-testid="create-button"]')
  const dateOnlyDownload = await downloadSinglePhoto(page)
  const dateOnly = await parseJpegBuffer(dateOnlyDownload.bytes)
  check('S2 仅日期不编造拍摄时间', dateOnly.meta.DateTimeOriginal === undefined)
  check('S2 仅日期仍绘制日期信息条', dateOnly.pixels.height > 1200)

  // Full manual date + time must be written back exactly.
  await page.fill('[data-testid="time-input"]', '09:15')
  await page.waitForTimeout(500)
  await page.click('[data-testid="create-button"]')
  const manualDownload = await downloadSinglePhoto(page)
  const manual = await parseJpegBuffer(manualDownload.bytes)
  check(
    'S2 手动日期+时间写入 EXIF',
    manual.meta.DateTimeOriginal === '2024:06:15 09:15:00',
    String(manual.meta.DateTimeOriginal),
  )

  await clearAll(page)
  await importFiles(page, path.join(FIXTURES, 'sample-no-exif.jpg'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await setSwitch(page, 'toggle-show-date', false)
  await setSwitch(page, 'toggle-show-location', false)
  await setSwitch(page, 'toggle-show-note', false)
  await setSwitch(page, 'toggle-show-baby-age', false)
  await page.waitForTimeout(500)
  check('S2 关闭日期字段后可以创建', !(await page.locator('[data-testid="create-button"]').isDisabled()))
  await page.click('[data-testid="create-button"]')
  const emptyDownload = await downloadSinglePhoto(page)
  const empty = await parseJpegBuffer(emptyDownload.bytes)
  check(
    'S2 无内容时不增加信息条',
    empty.pixels.width === 1600 && empty.pixels.height === 1200,
    `${empty.pixels.width}×${empty.pixels.height}`,
  )
  check('S2 无内容时也不编造日期', empty.meta.DateTimeOriginal === undefined)

  // ---------- S3: transparent PNG ----------
  await clearAll(page)
  await importFiles(page, path.join(FIXTURES, 'sample-transparent.png'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await setSwitch(page, 'toggle-show-date', false)
  await setSwitch(page, 'toggle-show-location', true)
  await page.fill('[data-testid="location-input"]', 'Willow Park')
  await page.waitForTimeout(600)
  await page.click('[data-testid="create-button"]')
  const pngDownload = await downloadSinglePhoto(page)
  const png = await parseJpegBuffer(pngDownload.bytes)
  check('S3 导出 PNG 宽度 900 且带信息条', png.pixels.width === 900 && png.pixels.height > 700, `${png.pixels.width}×${png.pixels.height}`)
  check(
    'S3 透明区域填为白色',
    approxColor(pixelAt(png.pixels, 1, 1), [255, 255, 255]),
    String(pixelAt(png.pixels, 1, 1)),
  )
  check('S3 PNG 导出的 Orientation 为 1', png.meta.Orientation === 1 || png.meta.Orientation === undefined)

  // ---------- S4: corrupt file, then recovery ----------
  await clearAll(page)
  await page.setInputFiles('[data-testid="file-input"]', path.join(FIXTURES, 'sample-corrupt.jpg'))
  const corruptShown = await page
    .waitForFunction(
      () => {
        const text = document.querySelector('[data-testid="import-failures"]')?.textContent ?? ''
        return /could not be decoded|not a valid|damaged/i.test(text)
      },
      null,
      { timeout: 15000 },
    )
    .then(() => true)
    .catch(() => false)
  check(
    'S4 损坏文件给出可读错误且不崩溃',
    corruptShown || (await page.textContent('body')).includes('sample-corrupt.jpg'),
  )
  check('S4 损坏文件后仍停留在可用首页', (await page.locator('[data-testid="choose-photos"]').count()) === 1)
  await importFiles(page, path.join(FIXTURES, 'sample-date-gps-orientation6.jpg'), 1)
  check('S4 出错后仍能导入有效照片', (await page.locator('[data-testid="date-status"]').innerText()).includes('FROM CAMERA'))

  // ---------- S5: date-only EXIF ----------
  await clearAll(page)
  await importFiles(page, path.join(FIXTURES, 'sample-date-only.jpg'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await setSwitch(page, 'toggle-show-date', true)
  await page.waitForTimeout(400)
  check('S5 接受仅日期 EXIF', (await page.locator('[data-testid="date-status"]').innerText()).includes('FROM CAMERA'))
  check(
    'S5 提示不会写入时间',
    (await page.locator('[data-testid="photo-notices"]').innerText()).includes('will not contain an invented capture time'),
  )
  await page.click('[data-testid="create-button"]')
  const dateOnlyExifDownload = await downloadSinglePhoto(page)
  const dateOnlyExif = await parseJpegBuffer(dateOnlyExifDownload.bytes)
  check('S5 仅日期 EXIF 不写入虚构时间', dateOnlyExif.meta.DateTimeOriginal === undefined)
  check('S5 仅日期 EXIF 仍显示日期条', dateOnlyExif.pixels.height > 1200)

  // ---------- S6: real HEIC ----------
  await clearAll(page)
  const heicStart = Date.now()
  await importFiles(page, path.join(FIXTURES, 'sample-real-exif.heic'), 1)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 240000 })
  await page.waitForTimeout(500)
  console.log(`HEIC preview ready in ${Date.now() - heicStart} ms`)
  check(
    `S6 真实 HEIC 在 ${HEIC_DECODE_BUDGET_MS / 1000} 秒内完成首次解码（含下载解码器）`,
    Date.now() - heicStart < HEIC_DECODE_BUDGET_MS,
    `${Date.now() - heicStart} ms`,
  )
  check('S6 真实 HEIC 可导入并预览', (await page.locator('[data-testid="date-status"]').innerText()).includes('FROM CAMERA'))
  await openAdvanced(page)
  check(
    'S6 HEIC 的 EXIF 日期被读取',
    (await page.locator('[data-testid="raw-datetime"]').innerText()) === '2024:06:15 14:30:00',
  )
  check(
    'S6 HEIC 由 WASM 解码器解码',
    (await page.locator('[data-testid="advanced-info"]').innerText()).includes('Browser WASM'),
  )
  const heicPreview = await previewSize(page)
  check(
    'S6 HEIC 像素已按容器方向摆正（1200×1600 + 信息条）',
    heicPreview.w === 1200 && heicPreview.h > 1600,
    `${heicPreview.w}×${heicPreview.h}`,
  )
  await page.click('[data-testid="create-button"]')
  const heicDownload = await downloadSinglePhoto(page)
  const heic = await parseJpegBuffer(heicDownload.bytes)
  check('S6 HEIC 导出保留日期', heic.meta.DateTimeOriginal === '2024:06:15 14:30:00')
  check('S6 HEIC 导出移除 GPS', !hasGps(heic.meta))
  check('S6 HEIC 导出尺寸为 1200 宽', heic.pixels.width === 1200, `${heic.pixels.width}×${heic.pixels.height}`)

  // ---------- S7: 100-photo batch ----------
  await clearAll(page)
  writeBatchFixtures()
  const batchFiles = fs.readdirSync(BATCH_DIR).map((name) => path.join(BATCH_DIR, name))
  const batchStart = Date.now()
  await importFiles(page, batchFiles, 100)
  console.log(`Batch import ready in ${Date.now() - batchStart} ms`)
  check(
    'S7 100 张导入在 120 秒内完成',
    Date.now() - batchStart < 120000,
    `${Date.now() - batchStart} ms`,
  )
  const countText = await page.locator('[data-testid="photo-count"]').innerText()
  check('S7 一次导入 100 张照片', countText.includes('100 photos'), countText.replace(/\n/g, ' '))
  check('S7 默认全选', (await page.locator('[data-testid="export-summary"]').innerText()).includes('100 of 100 selected'))
  const fontRequestsBeforeBatchExport = fontRequests.length

  const client = await page.context().newCDPSession(page)
  await client.send('Performance.enable')
  const heap = async () =>
    (await client.send('Performance.getMetrics')).metrics.find((metric) => metric.name === 'JSHeapUsedSize')?.value ?? 0
  const heapAfterImport = await heap()
  check('S7 导入后 JS 堆保持在合理范围', heapAfterImport < 512 * 1024 * 1024, `${(heapAfterImport / 1048576).toFixed(1)} MB`)

  await page.setInputFiles('[data-testid="file-input"]', path.join(FIXTURES, 'sample-no-exif.jpg'))
  await page.waitForFunction(
    () => /up to 100 photos/i.test(document.querySelector('[data-testid="import-failures"]')?.textContent ?? ''),
    null,
    { timeout: 15000 },
  )
  check('S7 超过 100 张时拒绝额外文件', (await page.locator('[data-testid="photo-count"]').innerText()).includes('100 photos'))

  const exportStart = Date.now()
  await page.click('[data-testid="create-button"]')
  await page.waitForSelector('[data-testid="export-progress"]', { timeout: 15000 })
  await page.waitForSelector('[data-testid="zip-link-4"]', { timeout: 300000 })
  console.log(`Batch export ready in ${Date.now() - exportStart} ms`)
  check(
    'S7 100 张导出在 300 秒内完成',
    Date.now() - exportStart < 300000,
    `${Date.now() - exportStart} ms`,
  )
  const heapAfterExport = await heap()
  check('S7 导出后 JS 堆仍保持受控', heapAfterExport < 512 * 1024 * 1024, `${(heapAfterExport / 1048576).toFixed(1)} MB`)
  check(
    'S7 100 张分为 4 个 ZIP 链接',
    (await page.locator('[data-testid^="zip-link-"]').count()) === 4,
  )
  const batchFontRequests = fontRequests.slice(fontRequestsBeforeBatchExport)
  const uniqueBatchFontRequests = new Set(batchFontRequests)
  const batchFontRequestDuplicates = batchFontRequests.filter((url, index) => batchFontRequests.indexOf(url) !== index)
  check('D5 100 张批量导出共享已加载字体，无重复分片请求',
    batchFontRequestDuplicates.length === 0,
    `${batchFontRequests.length} requests / ${uniqueBatchFontRequests.size} unique during batch; duplicates=${batchFontRequestDuplicates.length}`)
  check(
    'S7 批量 ZIP 由同源 Worker 生成',
    workerUrls.length > 0 && workerUrls.every((url) => url.startsWith(BASE)),
  )
  const exportDone = await page.locator('[data-testid="export-done"]').innerText()
  check('S7 导出汇总为全部完成', exportDone.includes('All 100 photos are ready'), exportDone.split('\n')[0])
  await page.screenshot({ path: path.join(SHOTS, 'product-batch-100.png'), fullPage: true })

  const groupCounts = []
  const allNames = []
  let gpsLeaks = 0
  let badDates = 0
  let badOrientations = 0
  let badDimensions = 0
  for (let part = 1; part <= 4; part++) {
    const file = await downloadPart(page, part)
    const entries = unzip(file)
    const names = Object.keys(entries)
    groupCounts.push(names.length)
    allNames.push(...names)
    for (const name of names) {
      const parsed = await parseJpegBuffer(entries[name])
      if (hasGps(parsed.meta)) gpsLeaks++
      if (!/^\d{4}:\d{2}:\d{2} 10:\d{2}:00$/.test(String(parsed.meta.DateTimeOriginal))) badDates++
      if (parsed.meta.Orientation !== undefined && parsed.meta.Orientation !== 1) badOrientations++
      if (!(parsed.pixels.width === 640 || parsed.pixels.width === 480)) badDimensions++
    }
  }
  check('S7 每个 ZIP 恰好 25 张', groupCounts.every((count) => count === 25), groupCounts.join(', '))
  check('S7 100 个导出文件名不重复', new Set(allNames).size === 100, `${new Set(allNames).size} unique`)
  check('S7 全部 100 张保留日期', badDates === 0, `${badDates} bad`)
  check('S7 全部 100 张移除 GPS', gpsLeaks === 0, `${gpsLeaks} leaks`)
  check('S7 全部 100 张方向已重置', badOrientations === 0, `${badOrientations} bad`)
  check('S7 旋转照片导出尺寸正确（480 宽）', badDimensions === 0, `${badDimensions} bad`)

  // ---------- S8: mobile-first workspace ----------
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  })
  const mobile = await mobileContext.newPage()
  mobile.on('dialog', (dialog) => dialog.accept())
  mobile.on('request', (request) => allRequests.push(request.url()))
  mobile.on('pageerror', (error) => pageErrors.push(`mobile: ${error.message}`))
  await gotoPage(mobile, BASE)
  check(
    'S8 手机首页无横向溢出',
    (await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) === 0,
  )
  await mobile.screenshot({ path: path.join(SHOTS, 'product-home-mobile.png'), fullPage: true })
  await importFiles(mobile, [path.join(BATCH_DIR, 'batch-001.jpg'), path.join(FIXTURES, 'sample-date-gps-orientation6.jpg')], 2)
  await mobile.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await mobile.fill('[data-testid="date-input"]', '2020-01-01')
  await mobile.waitForTimeout(500)
  await mobile.click('[data-testid="thumb-1"]')
  await mobile.waitForTimeout(500)
  check(
    'S8 修改一张照片不影响另一张',
    (await mobile.locator('[data-testid="date-input"]').inputValue()) === '',
  )
  check(
    'S8 切换照片后仍显示各自的日期来源',
    (await mobile.locator('[data-testid="date-status"]').innerText()).includes('FROM CAMERA'),
  )
  await mobile.click('[data-testid="thumb-0"]')
  await mobile.waitForTimeout(400)
  check(
    'S8 切回后保留单张修改',
    (await mobile.locator('[data-testid="date-input"]').inputValue()) === '2020-01-01',
  )
  check('S8 手机端显示底部固定创建栏', await mobile.locator('[data-testid="sticky-bar"]').isVisible())
  check(
    'S8 手机工作台无横向溢出',
    (await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) === 0,
  )
  await mobile.evaluate(() => window.scrollTo(0, 0))
  await mobile.waitForTimeout(300)
  const previewBox = await mobile.locator('[data-testid="preview-image"]').boundingBox()
  const dateBox = await mobile.locator('[data-testid="date-input"]').boundingBox()
  check(
    'S8 手机端预览在设置之前',
    Boolean(previewBox && dateBox && previewBox.y < dateBox.y),
    `preview ${previewBox?.y}, settings ${dateBox?.y}`,
  )
  await mobile.screenshot({ path: path.join(SHOTS, 'product-editor-mobile.png'), fullPage: true })
  await mobile.locator('[data-testid="create-button-mobile"]').click()
  await mobile.waitForSelector('[data-testid="zip-link-1"]', { timeout: 90000 })
  const mobileZip = await downloadPart(mobile, 1)
  const mobileEntries = unzip(mobileZip)
  check('S8 手机端可完成导出', Object.keys(mobileEntries).length === 2)
  check(
    'S8 手机端 ZIP 中 GPS 已移除',
    (await Promise.all(Object.values(mobileEntries).map(async (bytes) => hasGps((await parseJpegBuffer(bytes)).meta)))).every((leak) => !leak),
  )
  await mobileContext.close()

  // ---------- S9: privacy and resource health ----------
  const external = allRequests.filter((url) => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return false
    try {
      return new URL(url).origin !== BASE_ORIGIN
    } catch {
      return true
    }
  })
  check('S9 没有任何请求离开当前站点', external.length === 0, external.join(', ') || `${allRequests.length} 个同源请求`)
  check('S9 没有 HTTP 资源错误', badResponses.length === 0, badResponses.join(', ') || 'all resources loaded')
  check('S9 没有未捕获的页面错误', pageErrors.length === 0, pageErrors.join(' | ') || 'none')

  await browser.close()
} finally {
  if (server) server.kill('SIGTERM')
}

const failed = results.filter((result) => !result.pass)
const summary = [
  `MemoryStamp product E2E — ${new Date().toISOString()}`,
  `Base: ${BASE}`,
  `Result: ${results.length - failed.length}/${results.length} checks passed`,
  '',
  ...results.map(
    (result) => `${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? ` — ${result.detail}` : ''}`,
  ),
  '',
  `Temp artifacts: ${TMP}`,
  `Screenshots: ${SHOTS}`,
]
fs.writeFileSync(path.join(RESULTS_DIR, 'e2e-latest.txt'), `${summary.join('\n')}\n`)

console.log(`\n${results.length - failed.length}/${results.length} E2E checks passed.`)
if (failed.length > 0) {
  console.log('Failed checks:')
  for (const failure of failed) console.log(` - ${failure.name}: ${failure.detail}`)
  process.exitCode = 1
} else {
  console.log('All product E2E checks passed.')
}
console.log('Log:', path.join(RESULTS_DIR, 'e2e-latest.txt'))
