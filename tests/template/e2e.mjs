/**
 * CR-005 模板专项 E2E（真实浏览器 + 生产构建）
 *
 * 覆盖：TM-001（默认模板与八模板入口）、TM-002（旧偏好迁移）、
 * TM-020（精选色可点选）、TM-021（恢复默认）、TM-022（颜色隔离与刷新持久化）、
 * TM-023（改色不改版式）、TM-003 的自动化子集（八模板各导出一张 JPEG）。
 *
 * Run: npm run build && node tests/template/e2e.mjs
 */
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import jpeg from 'jpeg-js'

const BASE = 'http://127.0.0.1:4174/'
const FIXTURE = path.resolve('tests/fixtures/sample-date-gps-orientation6.jpg')
const OUT_DIR = path.resolve(process.env.TEMPLATE_E2E_OUT_DIR ?? 'docs/screenshots/cr005-templates')
const RESULT = path.resolve(process.env.TEMPLATE_E2E_RESULT ?? 'docs/test-results/template-e2e.txt')
const TEMPLATES = ['signature', 'gallery', 'instant', 'diary', 'cinema', 'milestone', 'postcard', 'retro']
const PREF_KEY = 'memorystamp.preferences.v1'

fs.mkdirSync(OUT_DIR, { recursive: true })
fs.mkdirSync(path.dirname(RESULT), { recursive: true })

const results = []
function check(name, condition, detail = '') {
  results.push(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
  console.log(results.at(-1))
}
function retroDateRegion(buffer) {
  const { data, width, height } = jpeg.decode(buffer, { useTArray: true })
  const x0 = Math.floor(width * 0.5), y0 = Math.floor(height * 0.9)
  let orange = 0
  const roi = []
  for (let y = y0; y < height; y++) for (let x = x0; x < width; x++) {
    const i = (y * width + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2]
    if (r > 220 && g > 100 && g < 220 && b < 150) orange++
    roi.push(r, g, b)
  }
  return { width, height, orange, roi }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function ensureServer() {
  try {
    const res = await fetch(BASE)
    if (res.ok) return null
  } catch {}
  if (!fs.existsSync(path.resolve('dist/index.html'))) throw new Error('dist/index.html 缺失，先 npm run build')
  const child = spawn(
    process.execPath,
    [path.resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4174', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  )
  for (let i = 0; i < 80; i++) {
    await sleep(250)
    try {
      const res = await fetch(BASE)
      if (res.ok) return child
    } catch {}
  }
  child.kill('SIGTERM')
  throw new Error('preview server 未能启动')
}

async function importPhoto(page) {
  const input = page.locator('input[type="file"]').first()
  await input.setInputFiles(FIXTURE)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await page.waitForTimeout(600)
}

async function currentColor(page) {
  return (await page.locator('label .font-mono').first().innerText()).trim()
}

async function pickTemplate(page, id) {
  await page.click(`[data-testid="template-${id}"]`)
  await page.waitForTimeout(500)
}

let server = null
const pageErrors = []
try {
  server = await ensureServer()
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}),
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })
  const page = await context.newPage()
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => pageErrors.push(e.message))

  // ---------- TM-001 全新会话 ----------
  await page.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'load' })
  await importPhoto(page)

  const count = await page.locator('button[data-testid^="template-"]').count()
  check('TM-001 编辑器展示 8 个模板按钮', count === 8, String(count))
  check(
    'TM-001 默认选中 signature',
    (await page.locator('[data-testid="template-signature"]').getAttribute('aria-pressed')) === 'true',
  )
  for (const id of TEMPLATES) {
    check(`TM-001 模板入口存在 ${id}`, (await page.locator(`[data-testid="template-${id}"]`).count()) === 1)
  }

  // ---------- TM-020 / TM-021 精选色与恢复默认 ----------
  check('TM-020 signature 默认色为 #FFFFFF', (await currentColor(page)) === '#FFFFFF', await currentColor(page))
  const swatch = page.locator('button[aria-label="#DCE7EF"]')
  check('TM-020 精选色板包含 #DCE7EF', (await swatch.count()) === 1)
  await swatch.click()
  await page.waitForTimeout(500)
  check('TM-020 点选精选色立即生效', (await currentColor(page)) === '#DCE7EF', await currentColor(page))
  await page.getByRole('button', { name: 'Restore default' }).click()
  await page.waitForTimeout(500)
  check('TM-021 恢复默认颜色', (await currentColor(page)) === '#FFFFFF', await currentColor(page))

  // ---------- TM-022 颜色隔离 ----------
  await page.locator('button[aria-label="#E3E4E6"]').click()
  await page.waitForTimeout(400)
  await pickTemplate(page, 'cinema')
  check('TM-022 切换模板不串色（cinema 仍为默认）', (await currentColor(page)) === '#161616', await currentColor(page))
  await pickTemplate(page, 'signature')
  check('TM-022 返回后保留自选色', (await currentColor(page)) === '#E3E4E6', await currentColor(page))

  // ---------- TM-022 刷新持久化 ----------
  await pickTemplate(page, 'diary')
  await page.locator('button[aria-label="#F3E1DF"]').click()
  await page.waitForTimeout(600)
  await page.reload({ waitUntil: 'load' })
  await importPhoto(page)
  await pickTemplate(page, 'diary')
  check('TM-022 刷新后保留 diary 自选色', (await currentColor(page)) === '#F3E1DF', await currentColor(page))

  // ---------- TM-002 旧偏好迁移 ----------
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ template: 'warm-diary', showDate: true, jpegQuality: 0.9 }))
  }, PREF_KEY)
  await page.reload({ waitUntil: 'load' })
  await importPhoto(page)
  check(
    'TM-002 warm-diary 迁移为 diary',
    (await page.locator('[data-testid="template-diary"]').getAttribute('aria-pressed')) === 'true',
  )
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ template: 'dark-film', showDate: true }))
  }, PREF_KEY)
  await page.reload({ waitUntil: 'load' })
  await importPhoto(page)
  check(
    'TM-002 dark-film 迁移为 cinema',
    (await page.locator('[data-testid="template-cinema"]').getAttribute('aria-pressed')) === 'true',
  )
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ template: 'not-a-template', showDate: true }))
  }, PREF_KEY)
  await page.reload({ waitUntil: 'load' })
  await importPhoto(page)
  check(
    'TM-002 未知 ID 回退 signature',
    (await page.locator('[data-testid="template-signature"]').getAttribute('aria-pressed')) === 'true',
  )
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ template: 'signature', templateColors: { signature: 'red', cinema: '#123456' } }))
  }, PREF_KEY)
  await page.reload({ waitUntil: 'load' })
  await importPhoto(page)
  await pickTemplate(page, 'signature')
  check('TM-022 非法颜色被丢弃', (await currentColor(page)) === '#FFFFFF', await currentColor(page))
  await pickTemplate(page, 'cinema')
  check('TM-022 合法颜色被保留', (await currentColor(page)) === '#123456', await currentColor(page))

  // ---------- TM-003 子集：八模板各导出真实 JPEG ----------
  const sizes = {}
  for (const id of TEMPLATES) {
    await pickTemplate(page, id)
    const retroPreviewDataUrl = id === 'retro'
      ? await page.locator('[data-testid="preview-image"]').evaluate(async (img) => {
          const blob = await fetch(img.src).then((response) => response.blob())
          return await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result)
            reader.onerror = reject
            reader.readAsDataURL(blob)
          })
        })
      : null
    await page.screenshot({ path: path.join(OUT_DIR, `${id}-editor.png`) })
    await page.click('[data-testid="create-button"]')
    const link = page.locator('[data-testid="photo-link-1"]')
    await link.waitFor({ timeout: 180000 })
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
    const file = path.join(OUT_DIR, `${id}.jpg`)
    await download.saveAs(file)
    const decoded = jpeg.decode(fs.readFileSync(file), { useTArray: true })
    sizes[id] = `${decoded.width}×${decoded.height}`
    console.log(`EXPORT ${id} → ${sizes[id]} bytes=${fs.statSync(file).size}`)
    if (id === 'retro' && retroPreviewDataUrl) {
      const preview = retroDateRegion(Buffer.from(retroPreviewDataUrl.split(',')[1], 'base64'))
      const exported = retroDateRegion(fs.readFileSync(file))
      const meanPixelDifference = preview.roi.length === exported.roi.length
        ? preview.roi.reduce((sum, value, index) => sum + Math.abs(value - exported.roi[index]), 0) / preview.roi.length
        : Infinity
      check('VIS-05 Retro 预览与最终 JPEG 均绘制完整点阵日期',
        preview.orange > 0 && exported.orange > 0 && preview.width === exported.width && preview.height === exported.height &&
        meanPixelDifference < 12,
        JSON.stringify({ preview: { ...preview, roi: undefined }, exported: { ...exported, roi: undefined }, meanPixelDifference }))
    }
    const cont = page.locator('[data-testid="export-continue"]')
    if (await cont.count()) {
      await cont.click()
      await page.waitForTimeout(500)
    }
    const clear = page.getByRole('button', { name: /Start a new set|处理新照片/ })
    if (await clear.count()) {
      await clear.click()
      await page.waitForTimeout(500)
    }
    if ((await page.locator('[data-testid="preview-image"]').count()) === 0) await importPhoto(page)
  }
  check('TM-003 八模板均产出真实 JPEG', Object.keys(sizes).length === 8, JSON.stringify(sizes))
  check('TM-017 外框模板画布高于原图', Object.entries(sizes).filter(([k]) => k !== 'retro').every(([, v]) => Number(v.split('×')[1]) > 1600), JSON.stringify(sizes))
  check('TM-018 retro 保持原图尺寸', sizes.retro.split('×')[1] === '1600', sizes.retro)

  // D5: delay font files while rapidly changing template and text. The final
  // preview must agree with the JPEG export created from the current snapshot.
  const raceContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })
  await raceContext.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ template: 'signature', showDate: true })), PREF_KEY)
  const racePage = await raceContext.newPage()
  const raceFontRequests = []
  await racePage.route('**/*.woff2', async (route) => {
    raceFontRequests.push(route.request().url())
    await sleep(500)
    await route.continue()
  })
  await racePage.goto(BASE, { waitUntil: 'load' })
  await importPhoto(racePage)
  await racePage.locator('[data-testid="template-instant"]').click()
  await racePage.locator('[data-testid="template-gallery"]').click()
  if ((await racePage.locator('[data-testid="note-input"]').count()) === 0) {
    await racePage.locator('[data-testid="toggle-show-note"]').click()
  }
  await racePage.locator('[data-testid="note-input"]').fill('Latest text after a rapid template switch — 京都旅行 with Mia, a long line that must belong to the final Gallery preview and export.')
  await racePage.waitForFunction(() => {
    const image = document.querySelector('[data-testid="preview-image"]')
    return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && !document.querySelector('[data-testid="preview-rendering"]')
  }, { timeout: 120000 })
  const previewDimensions = await racePage.locator('[data-testid="preview-image"]').evaluate((image) => ({ width: image.naturalWidth, height: image.naturalHeight }))
  const finalTemplate = await racePage.locator('[data-testid="template-gallery"]').getAttribute('aria-pressed')
  await racePage.locator('[data-testid="create-button"]').click()
  const raceLink = racePage.locator('[data-testid="photo-link-1"]')
  await raceLink.waitFor({ timeout: 180000 })
  const [raceDownload] = await Promise.all([racePage.waitForEvent('download'), raceLink.click()])
  const racePath = await raceDownload.path()
  const raceJpeg = jpeg.decode(fs.readFileSync(racePath), { useTArray: true })
  const previewRatio = previewDimensions.width / previewDimensions.height
  const exportRatio = raceJpeg.width / raceJpeg.height
  const uniqueRaceRequests = new Set(raceFontRequests)
  check('D5 rapid template/text switch leaves the final Gallery preview and export consistent',
    finalTemplate === 'true' && Math.abs(previewRatio - exportRatio) < 0.002,
    JSON.stringify({ finalTemplate, previewDimensions, exportDimensions: { width: raceJpeg.width, height: raceJpeg.height }, previewRatio, exportRatio }))
  check('D5 preview and export share cached same-origin font resources',
    raceFontRequests.length > 0 && uniqueRaceRequests.size === raceFontRequests.length && raceFontRequests.every((url) => new URL(url).origin === new URL(BASE).origin),
    `${uniqueRaceRequests.size} unique font requests`)
  await raceContext.close()

  check('SEC 无未捕获页面错误', pageErrors.length === 0, pageErrors.join(' | ') || 'none')

  await browser.close()
} finally {
  server?.kill('SIGTERM')
}

const failed = results.filter((r) => r.startsWith('FAIL'))
const header = `CR-005 template E2E — ${new Date().toISOString()}\n${results.length - failed.length}/${results.length} passed\n`
fs.writeFileSync(RESULT, `${header}\n${results.join('\n')}\n`)
console.log(`\n${results.length - failed.length}/${results.length} template E2E checks passed.`)
if (failed.length) {
  console.log('Failed checks:\n' + failed.join('\n'))
  process.exitCode = 1
}
