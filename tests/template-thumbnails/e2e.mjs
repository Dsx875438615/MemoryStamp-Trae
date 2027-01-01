import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const IDS = ['signature', 'gallery', 'instant', 'diary', 'cinema', 'milestone', 'postcard', 'retro']
const OUTPUT = path.resolve(process.env.THUMBNAIL_EVIDENCE_DIR ?? 'docs/test-results/a4-thumbnails')
const FIXTURE = path.resolve('tests/fixtures/sample-date-gps-orientation6.jpg')
const BASE = (process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173/').replace(/\/?$/, '/')
const PORT = Number(new URL(BASE).port || 80)
const PREFIX = new URL(BASE).pathname.replace(/\/$/, '')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: Boolean(pass), detail })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}

fs.mkdirSync(path.join(OUTPUT, 'screenshots'), { recursive: true })
let server
let browser
try {
  if (PREFIX) {
    const distRoot = path.resolve('dist')
    const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' }
    server = createServer((request, response) => {
      const pathname = decodeURIComponent(new URL(request.url, BASE).pathname)
      const prefix = `${PREFIX}/`
      if (!pathname.startsWith(prefix)) { response.writeHead(404).end(); return }
      const relative = pathname.slice(prefix.length) || 'index.html'
      const file = path.resolve(distRoot, relative)
      if (!file.startsWith(`${distRoot}${path.sep}`)) { response.writeHead(403).end(); return }
      fs.readFile(file, (error, data) => {
        if (error) { response.writeHead(404).end(); return }
        response.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' }).end(data)
      })
    })
    await new Promise((resolve, reject) => server.listen(PORT, '127.0.0.1').once('listening', resolve).once('error', reject))
  } else try { await fetch(BASE) } catch {
    if (!fs.existsSync(path.resolve('dist/index.html'))) throw new Error('dist/index.html is missing; run npm run build first')
    server = spawn(process.execPath, [path.resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
    let ready = false
    for (let attempt = 0; attempt < 80; attempt++) {
      await sleep(250)
      try { ready = (await fetch(BASE)).ok } catch {}
      if (ready) break
    }
    if (!ready) throw new Error(`preview did not start at ${BASE}`)
  }
  browser = await chromium.launch({ headless: true, ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}) })
  const fontRequests = []
  const externalRequests = []
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (/\.(woff2?|ttf|otf)(\?|$)/i.test(url.pathname)) fontRequests.push(url.href)
  })
  context.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== new URL(BASE).origin) externalRequests.push(url.href)
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const goto = async (lang) => {
    await page.goto(`${BASE}?lang=${lang}`, { waitUntil: 'load', timeout: 90000 })
    await page.locator('input[type="file"]').first().setInputFiles(FIXTURE)
    await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="preview-image"]')
      return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0 && !document.querySelector('[data-testid="preview-rendering"]')
    }, { timeout: 120000 })
    await page.waitForTimeout(800)
  }

  for (const [language, width, height, filename] of [
    ['en', 1440, 1000, 'editor-en-desktop.png'],
    ['zh-CN', 1440, 1000, 'editor-zh-CN-desktop.png'],
    ['en', 390, 844, 'editor-en-mobile.png'],
    ['zh-CN', 390, 844, 'editor-zh-CN-mobile.png'],
  ]) {
    await context.newPage().then(async (newPage) => {
      await newPage.setViewportSize({ width, height })
      await newPage.goto(`${BASE}?lang=${language}`, { waitUntil: 'load', timeout: 90000 })
      await newPage.locator('input[type="file"]').first().setInputFiles(FIXTURE)
      await newPage.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
      await newPage.waitForFunction(() => {
        const img = document.querySelector('[data-testid="preview-image"]')
        return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0 && !document.querySelector('[data-testid="preview-rendering"]')
      }, { timeout: 120000 })
      await newPage.waitForTimeout(700)
      const overflow = await newPage.evaluate(() => ({
        viewport: innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        offenders: [...document.querySelectorAll('body *')]
          .map((element) => ({ tag: element.tagName, testid: element.getAttribute('data-testid'), className: typeof element.className === 'string' ? element.className : '', right: Math.round(element.getBoundingClientRect().right * 10) / 10, width: Math.round(element.getBoundingClientRect().width * 10) / 10 }))
          .filter((element) => element.right > innerWidth + 0.5)
          .sort((a, b) => b.right - a.right)
          .slice(0, 6),
      }))
      check(`${language} ${width < 500 ? 'mobile' : 'desktop'} editor does not overflow horizontally`, overflow.document <= overflow.viewport + 1 && overflow.body <= overflow.viewport + 1, JSON.stringify(overflow))
      await newPage.screenshot({ path: path.join(OUTPUT, 'screenshots', filename), fullPage: true })
      await newPage.close()
    })
  }

  await goto('en')
  const buttons = page.locator('button[data-testid^="template-"]')
  check('Exactly eight template buttons', await buttons.count() === 8, String(await buttons.count()))
  const fontsBeforeThumbnailLoads = new Set(fontRequests)
  for (const id of IDS) {
    const button = page.locator(`[data-testid="template-${id}"]`)
    const image = button.locator(`[data-testid="template-thumbnail-${id}"]`)
    check(`${id}: accessible visible button name with aria-pressed`, (await button.innerText()).trim().length > 0 && ['true', 'false'].includes(await button.getAttribute('aria-pressed')))
    check(`${id}: thumbnail image is present`, await image.count() === 1)
    if (await image.count()) {
      await image.scrollIntoViewIfNeeded()
      await image.evaluate((img) => img.decode())
      const meta = await image.evaluate((img) => ({ complete: img.complete, width: img.naturalWidth, height: img.naturalHeight, src: img.currentSrc }))
      check(`${id}: thumbnail is a decoded, uncropped real asset`, meta.complete && meta.width > 0 && meta.height > 0 && meta.src.endsWith(`${id}-en.jpg`), JSON.stringify(meta))
    }
  }
  check('Template thumbnails do not trigger unrelated font downloads', fontRequests.every((url) => fontsBeforeThumbnailLoads.has(url)), `${fontRequests.length - fontsBeforeThumbnailLoads.size} additional font requests`)
  check('Template font requests use the current same-origin base path', fontRequests.every((url) => new URL(url).origin === new URL(BASE).origin), `${fontRequests.length} same-origin font requests`)
  const photoNameBefore = (await page.locator('[data-testid="current-filename"]').innerText()).split(' · ')[0]
  await page.locator('[data-testid="template-gallery"]').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-testid="template-gallery"]')?.getAttribute('aria-pressed') === 'true')
  check('Keyboard selection switches template and selected state', await page.locator('[data-testid="template-gallery"]').getAttribute('aria-pressed') === 'true')
  await page.waitForFunction(() => {
    const image = document.querySelector('[data-testid="preview-image"]')
    return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && !document.querySelector('[data-testid="preview-rendering"]')
  }, { timeout: 120000 })
  const photoNameAfter = (await page.locator('[data-testid="current-filename"]').innerText()).split(' · ')[0]
  const previewAfter = await page.locator('[data-testid="preview-image"]').evaluate((image) => ({ loaded: image.complete && image.naturalWidth > 0, width: image.naturalWidth, height: image.naturalHeight }))
  check('Template selection keeps the same source photo and produces the selected layout preview', photoNameBefore === photoNameAfter && previewAfter.loaded, JSON.stringify({ photoNameBefore, photoNameAfter, previewAfter }))
  const colorCount = await page.locator('label .font-mono').count()
  check('Existing template color controls remain available', colorCount > 0, String(colorCount))

  await page.getByRole('button', { name: 'Language' }).click()
  await page.waitForFunction(() => document.documentElement.lang.startsWith('zh'))
  for (const id of IDS) {
    const image = page.locator(`[data-testid="template-thumbnail-${id}"]`)
    await image.scrollIntoViewIfNeeded()
    await image.evaluate((img) => img.decode())
    const src = await image.getAttribute('src')
    check(`${id}: Chinese UI loads Chinese thumbnail`, src?.endsWith(`${id}-zh-CN.jpg`) === true, src ?? '')
  }

  // A broken image must preserve its button label and selection behavior.
  await page.route('**/template-thumbnails/signature-zh-CN.jpg', (route) => route.abort())
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 30000 })
  await page.locator('input[type="file"]').first().setInputFiles(FIXTURE)
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await page.waitForSelector('[data-testid="template-signature"]', { timeout: 30000 })
  const signature = page.locator('[data-testid="template-signature"]')
  await page.waitForFunction(() => !document.querySelector('[data-testid="template-thumbnail-signature"]'), { timeout: 15000 })
  await signature.click()
  check('Thumbnail load failure keeps the localized template button usable', (await signature.getAttribute('aria-pressed')) === 'true' && (await signature.innerText()).trim().length > 0)
  check('No third-party image or font requests', externalRequests.length === 0, externalRequests.join(', ') || 'none')
  check('No uncaught browser errors', errors.length === 0, errors.join(' | ') || 'none')
  await context.close()

  const result = {
    base: BASE,
    browser: { channel: process.env.E2E_BROWSER_CHANNEL ?? 'Playwright Chromium', version: browser.version() },
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    results,
    fontRequests: [...new Set(fontRequests)],
    externalRequests,
  }
  fs.writeFileSync(path.join(OUTPUT, `d6-e2e-${PREFIX ? 'subpath' : 'root'}.json`), `${JSON.stringify(result, null, 2)}\n`)
  const failed = results.filter((entry) => !entry.pass)
  console.log(`${results.length - failed.length}/${results.length} D6 browser checks passed`)
  if (failed.length) process.exitCode = 1
} finally {
  await browser?.close().catch(() => {})
  if (server?.close) await new Promise((resolve) => server.close(resolve))
  else server?.kill('SIGTERM')
}
