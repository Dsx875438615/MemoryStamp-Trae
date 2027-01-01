/** Verify real self-hosted font requests on a GitHub Pages project subpath build. */
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'node:http'
import { chromium } from 'playwright'

const BASE = process.env.FONT_E2E_BASE_URL ?? 'http://127.0.0.1:4179/MemoryStamp-Trae/'
const OUT = path.resolve('docs/test-results/d5-font-system-20261205-final/subpath-e2e.json')
const FIXTURE = path.resolve('tests/fixtures/sample-date-gps-orientation6.jpg')
const PREF_KEY = 'memorystamp.preferences.v1'
const distRoot = path.resolve('dist')
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' }
const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, BASE).pathname)
  const prefix = '/MemoryStamp-Trae/'
  if (!pathname.startsWith(prefix)) { response.writeHead(404).end(); return }
  const relative = pathname.slice(prefix.length) || 'index.html'
  const file = path.resolve(distRoot, relative)
  if (!file.startsWith(`${distRoot}${path.sep}`)) { response.writeHead(403).end(); return }
  fs.readFile(file, (error, data) => {
    if (error) { response.writeHead(404).end(); return }
    response.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' }).end(data)
  })
})
const browser = await chromium.launch({ headless: true, ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}) })
try {
  await new Promise((resolve, reject) => server.listen(4179, '127.0.0.1').once('listening', resolve).once('error', reject))

  const context = await browser.newContext()
  await context.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
    template: 'signature', showDate: true, showTime: false, showLocation: false,
    showBabyAge: false, showNickname: false, showNote: false, showCoordinates: false,
    outputLang: 'zh-CN', dateFormat: 'month-d-year', timeFormat: '12h', ageFormat: 'long',
    locationFormat: 'city_country', jpegQuality: 0.92,
  })), PREF_KEY)
  const page = await context.newPage()
  const fontRequests = [], externalRequests = [], pageErrors = []
  const consoleErrors = [], failedRequests = []
  page.on('request', (request) => {
    if (request.url().endsWith('.woff2')) {
      fontRequests.push(request.url())
      if (new URL(request.url()).origin !== new URL(BASE).origin) externalRequests.push(request.url())
    }
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('requestfailed', (request) => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }))
  await page.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await page.waitForTimeout(500)
  if ((await page.locator('input[type="file"]').count()) === 0) {
    throw new Error(JSON.stringify({ url: page.url(), title: await page.title(), body: (await page.locator('body').innerText()).slice(0, 400), pageErrors, consoleErrors, failedRequests }))
  }
  await page.locator('input[type="file"]').first().setInputFiles(FIXTURE)
  await page.waitForFunction(() => {
    const image = document.querySelector('[data-testid="preview-image"]')
    return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && !document.querySelector('[data-testid="preview-rendering"]')
  }, { timeout: 90000 })
  const hasPreview = (await page.locator('[data-testid="preview-image"]').count()) === 1
  const pathCorrect = fontRequests.length > 0 && fontRequests.every((url) => new URL(url).pathname.startsWith('/MemoryStamp-Trae/assets/'))
  const sameOrigin = externalRequests.length === 0
  const result = {
    baseUrl: BASE,
    browser: browser.version(),
    node: process.version,
    fontRequests,
    pageErrors,
    checks: {
      subpathAppLoads: hasPreview,
      fontAssetsUseViteBasePath: pathCorrect,
      allFontRequestsSameOrigin: sameOrigin,
      noPageErrors: pageErrors.length === 0,
    },
  }
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result, null, 2))
  if (!Object.values(result.checks).every(Boolean)) process.exitCode = 1
  await context.close()
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
}
