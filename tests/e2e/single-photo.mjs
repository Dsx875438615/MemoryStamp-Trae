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
  console.log(`${condition ? '通过' : '失败'}  ${name}${detail ? ` — ${detail}` : ''}`)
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
  if (message.type() === 'error') console.log('浏览器控制台错误：', message.text())
})

await page.goto(BASE, { waitUntil: 'networkidle' })

// ---------- Scenario 1: full EXIF, GPS, orientation 6 ----------
await loadPhoto(page, 'sample-date-gps-orientation6.jpg')
check('S1 状态显示 EXIF 日期有效', (await page.textContent('[data-testid="exif-status"]')).includes('有效'))
check(
  'S1 原始 DateTimeOriginal 原样显示',
  (await page.textContent('[data-testid="raw-datetime"]')) === '2024:06:15 14:30:00',
)
check(
  'S1 原始解码像素为 1600x1200',
  (await page.textContent('[data-testid="decoded-size"]')).includes('1600 × 1200'),
)

await page.waitForSelector('[data-testid="stamped-preview"]')
// GPS must not be visible until the reader explicitly reveals it.
const bodyBeforeReveal = await page.textContent('body')
check(
  'S1 GPS 坐标默认隐藏',
  bodyBeforeReveal.includes('存在（默认隐藏）') && !bodyBeforeReveal.includes('35.011600'),
)
await page.getByRole('button', { name: '显示' }).click()
const bodyAfterReveal = await page.textContent('body')
check('S1 GPS 可按需显示', bodyAfterReveal.includes('35.011600'))
const previewDims = await page.$eval('[data-testid="stamped-preview"]', (img) => ({
  w: img.naturalWidth,
  h: img.naturalHeight,
}))
check(
  'S1 预览方向正确（宽 1200，1600 高照片下方增加信息条）',
  previewDims.w === 1200 && previewDims.h > 1600,
  `${previewDims.w}x${previewDims.h}`,
)

// Long text must not break the layout or crash the renderer.
await page.check('[data-testid="toggle-show-location"]')
await page.check('[data-testid="toggle-show-note"]')
await page.fill('input[placeholder="例如：日本京都"]', '日本京都 — 一个用于测试换行的超长地点名称')
await page.fill('input[placeholder="例如：第一次看海"]', '这是一段很长的备注，用来验证信息条内可以自动换行而不会溢出')
await page.waitForTimeout(600)
const longDims = await page.$eval('[data-testid="stamped-preview"]', (img) => ({
  w: img.naturalWidth,
  h: img.naturalHeight,
}))
check('S1 长文本会增高信息条而不是溢出', longDims.h > previewDims.h, `${longDims.h}px 信息条区域`)
await page.screenshot({ path: path.join(SHOTS, 'phase1-editor.png'), fullPage: true })

const reportText1 = await exportAndSave(page, path.join(TMP, 'scenario1.jpg'))
check('S1 应用内校验未报告失败', !reportText1.includes('失败'), reportText1.slice(0, 80))
const exported1 = await parseJpeg(path.join(TMP, 'scenario1.jpg'))
const bar1 = exported1.pixels.height - 1600
check(
  'S1 导出像素宽 1200，且带底部信息条',
  exported1.pixels.width === 1200 && bar1 > 0,
  `${exported1.pixels.width}x${exported1.pixels.height}, bar ${bar1}px`,
)
check('S1 DateTimeOriginal 完全保留', exported1.meta.DateTimeOriginal === '2024:06:15 14:30:00')
check('S1 导出的 Orientation 为 1', exported1.meta.Orientation === 1)
check(
  'S1 导出文件不含 GPS 标签',
  exported1.meta.latitude === undefined &&
    exported1.meta.longitude === undefined &&
    exported1.meta.GPSLatitude === undefined,
)
check(
  'S1 导出文件不含相机/所有者元数据',
  exported1.meta.Make === undefined &&
    exported1.meta.Model === undefined &&
    exported1.meta.BodySerialNumber === undefined,
)
const corner = bottomLeftPixel(exported1.pixels)
check(
  'S1 信息条背景确实已绘制',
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
  'S1 ZIP 文件名按拍摄月份分组',
  zipDownload.suggestedFilename() === 'memorystamp-2024-06.zip',
  zipDownload.suggestedFilename(),
)
const zipEntries = unzipSync(new Uint8Array(fs.readFileSync(zipPath)))
const zipNames = Object.keys(zipEntries)
check(
  'S1 ZIP 内只包含加水印的 JPEG',
  zipNames.length === 1 && zipNames[0].endsWith('_memorystamp.jpg'),
  zipNames.join(', '),
)
const zippedJpeg = Buffer.from(zipEntries[zipNames[0]] ?? [])
const zippedMeta = (await exifr.parse(zippedJpeg, RAW_OPTIONS)) ?? {}
const zippedPixels = jpeg.decode(zippedJpeg, { useTArray: true })
check(
  'S1 ZIP 内 JPEG 保留日期、方向和尺寸',
  zippedMeta.DateTimeOriginal === '2024:06:15 14:30:00' &&
    zippedMeta.Orientation === 1 &&
    zippedPixels.width === 1200 &&
    zippedPixels.height > 1600,
  `${zippedPixels.width}x${zippedPixels.height}`,
)
check(
  'S1 ZIP 内 JPEG 不含 GPS',
  zippedMeta.latitude === undefined && zippedMeta.longitude === undefined,
)
check(
  'S1 ZIP 压缩在配置 base 下加载的 Web Worker 中运行',
  workerUrls.length > 0 && workerUrls.every((url) => url.startsWith(BASE)),
  workerUrls.map((url) => url.replace(BASE, './')).join(', ') || '无 Worker',
)

// ---------- Scenario 2: no EXIF at all ----------
await loadPhoto(page, 'sample-no-exif.jpg')
check('S2 报告缺少日期', (await page.textContent('[data-testid="exif-status"]')).includes('缺少日期'))
check('S2 日期字段无日期时禁止导出', await page.isDisabled('[data-testid="export-button"]'))
const warningText = await page.textContent('body')
check('S2 说明未使用文件修改时间', warningText.includes('文件修改时间不会被当作拍摄日期'))

await page.uncheck('[data-testid="toggle-show-date"]')
await page.waitForTimeout(300)
check('S2 关闭日期字段后可以导出', !(await page.isDisabled('[data-testid="export-button"]')))
const reportText2 = await exportAndSave(page, path.join(TMP, 'scenario2.jpg'))
check('S2 校验未报告失败', !reportText2.includes('失败'))
const exported2 = await parseJpeg(path.join(TMP, 'scenario2.jpg'))
check('S2 未编造 DateTimeOriginal', exported2.meta.DateTimeOriginal === undefined)
check('S2 导出的 Orientation 为 1', exported2.meta.Orientation === 1)
check(
  'S2 空内容不增加信息条（照片像素不变）',
  exported2.pixels.width === 1600 && exported2.pixels.height === 1200,
  `${exported2.pixels.width}x${exported2.pixels.height}`,
)

// ---------- Scenario 3: transparent PNG ----------
await loadPhoto(page, 'sample-transparent.png')
check('S3 接受 PNG', (await page.textContent('[data-testid="exif-status"]')).includes('缺少日期'))
await page.uncheck('[data-testid="toggle-show-date"]')
await page.fill('input[placeholder="例如：日本京都"]', '测试地点')
await page.waitForTimeout(400)
const reportText3 = await exportAndSave(page, path.join(TMP, 'scenario3.jpg'))
check('S3 校验未报告失败', !reportText3.includes('失败'))
const exported3 = await parseJpeg(path.join(TMP, 'scenario3.jpg'))
check('S3 导出像素宽 900，且带信息条', exported3.pixels.width === 900 && exported3.pixels.height > 700)
const corner3 = bottomLeftPixel(exported3.pixels)
check('S3 信息条背景已绘制', corner3.every((value) => value > 245), `rgb(${corner3.join(',')})`)
const transparentCorner = topLeftPixel(exported3.pixels)
check(
  'S3 PNG 透明区域填充为白色',
  transparentCorner.every((value) => value > 245),
  `rgb(${transparentCorner.join(',')})`,
)

// ---------- Scenario 4: corrupted file, then recovery ----------
await page.setInputFiles('[data-testid="file-input"]', path.join(FIXTURES, 'sample-corrupt.jpg'))
const corruptErrorShown = await page
  .waitForFunction(() => document.body.innerText.includes('无法按 JPEG/PNG 解码'), null, { timeout: 8000 })
  .then(() => true)
  .catch(() => false)
const bodyAfterCorrupt = await page.textContent('body')
check(
  'S4 损坏文件给出可读错误',
  corruptErrorShown || bodyAfterCorrupt.includes('无法按 JPEG/PNG 解码'),
)
await loadPhoto(page, 'sample-date-gps-orientation6.jpg')
check(
  'S4 出错后仍能加载有效照片',
  (await page.textContent('[data-testid="exif-status"]')).includes('有效'),
)

// ---------- Scenario 5: manual date override ----------
if (!(await page.isChecked('[data-testid="toggle-show-date"]'))) {
  await page.check('[data-testid="toggle-show-date"]')
}
await page.fill('#manual-date', '2023-05-20')
await page.fill('#manual-time', '09:15')
await page.waitForTimeout(500)
const reportText5 = await exportAndSave(page, path.join(TMP, 'scenario5.jpg'))
check('S5 校验未报告失败', !reportText5.includes('失败'))
const exported5 = await parseJpeg(path.join(TMP, 'scenario5.jpg'))
check(
  'S5 手动日期/时间写入 EXIF',
  exported5.meta.DateTimeOriginal === '2023:05:20 09:15:00',
  String(exported5.meta.DateTimeOriginal),
)

// ---------- Scenario 6: date-only EXIF ----------
if (!(await page.isChecked('[data-testid="toggle-show-date"]'))) {
  await page.check('[data-testid="toggle-show-date"]')
}
await loadPhoto(page, 'sample-date-only.jpg')
const dateOnlyBody = await page.textContent('body')
check('S6 接受仅日期照片', (await page.textContent('[data-testid="exif-status"]')).includes('有效'))
check('S6 提示不会写入时间', dateOnlyBody.includes('不会写入拍摄时间'))
const reportText6 = await exportAndSave(page, path.join(TMP, 'scenario6.jpg'))
check('S6 校验未报告失败', !reportText6.includes('失败'))
const exported6 = await parseJpeg(path.join(TMP, 'scenario6.jpg'))
check('S6 未编造拍摄时间', exported6.meta.DateTimeOriginal === undefined)
check('S6 图片信息条包含日期', exported6.pixels.height > 1200)

// ---------- Privacy: no off-origin requests ----------
const external = requests.filter((url) => {
  if (url.startsWith('data:') || url.startsWith('blob:')) return false
  try {
    return new URL(url).origin !== BASE_ORIGIN
  } catch {
    return true
  }
})
check('P1 没有请求离开本地源', external.length === 0, external.join(', ') || `${requests.length} 个本地请求`)

check(
  'P2 base 路径下所有资源加载均无 HTTP 错误',
  badResponses.length === 0,
  badResponses.join(', ') || 'HTML/CSS/JS/favicon/Worker 全部加载成功',
)

await browser.close()

const failed = results.filter((result) => !result.pass)
console.log(`\n${results.length - failed.length}/${results.length} 项 E2E 检查通过。`)
if (failed.length > 0) {
  console.log('失败检查：')
  for (const failure of failed) console.log(` - ${failure.name}: ${failure.detail}`)
  process.exit(1)
}
console.log('所有 E2E 检查通过。产物：', TMP, '截图：', SHOTS)
