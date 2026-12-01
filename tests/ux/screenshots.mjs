/**
 * Capture product screenshots for CR-004 visual review.
 *
 * Run: npm run build -- --emptyOutDir false
 *      node tests/ux/screenshots.mjs --label=baseline
 *      node tests/ux/screenshots.mjs --label=after
 *
 * Writes docs/screenshots/ux-<label>-*.png. Uses the local Chrome channel
 * because the Playwright bundled Chromium is not installed in this workspace.
 */
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const LABEL = (process.argv.find((arg) => arg.startsWith('--label=')) ?? '--label=baseline').split('=')[1]
const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173/'
const SHOTS = path.resolve('docs/screenshots')
const EXAMPLES = ['public/examples/baby-morning.jpg', 'public/examples/toddler-steps.jpg', 'public/examples/family-picnic.jpg']

fs.mkdirSync(SHOTS, { recursive: true })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function ensureServer() {
  try {
    const response = await fetch(BASE)
    if (response.ok) return null
  } catch {
    // start below
  }
  if (!fs.existsSync(path.resolve('dist/index.html'))) {
    throw new Error('dist/index.html is missing. Run npm run build first.')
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
      // keep waiting
    }
  }
  child.kill('SIGTERM')
  throw new Error(`Preview server did not start on ${BASE}`)
}

const server = await ensureServer()
const browser = await chromium.launch({
  headless: true,
  ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : { channel: 'chrome' }),
})

try {
  const shot = async (page, name) => {
    const file = path.join(SHOTS, `ux-${LABEL}-${name}.png`)
    await page.screenshot({ path: file, fullPage: false })
    console.log('SHOT', file)
  }

  // Desktop, English and Chinese home.
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await desktop.newPage()
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="choose-photos"]')
  await shot(page, 'home-en')

  await page.locator('header button').last().click()
  await page.waitForTimeout(300)
  await shot(page, 'home-zh')
  await page.locator('header button').last().click()
  await page.waitForTimeout(300)

  // Single photo workspace.
  await page.setInputFiles('[data-testid="file-input"]', [EXAMPLES[0]])
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await page.waitForTimeout(600)
  await shot(page, 'editor-single')

  // Multi photo workspace.
  await page.setInputFiles('[data-testid="file-input"]', [EXAMPLES[1], EXAMPLES[2]])
  await page.waitForFunction(() => {
    const count = document.querySelector('[data-testid="photo-count"]')
    return count && /3/.test(count.textContent ?? '')
  }, { timeout: 60000 })
  await page.waitForTimeout(800)
  await shot(page, 'editor-batch')

  // Mobile home and workspace.
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const phone = await mobile.newPage()
  await phone.goto(BASE, { waitUntil: 'networkidle' })
  await phone.waitForSelector('[data-testid="choose-photos"]')
  await shot(phone, 'home-mobile')
  await phone.setInputFiles('[data-testid="file-input"]', [EXAMPLES[0]])
  await phone.waitForSelector('[data-testid="preview-image"]', { timeout: 60000 })
  await phone.waitForTimeout(600)
  await shot(phone, 'editor-mobile')

  await mobile.close()
  await desktop.close()
} finally {
  await browser.close()
  if (server) server.kill('SIGTERM')
}

console.log('DONE')
