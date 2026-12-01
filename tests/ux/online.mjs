/**
 * CR-004 online smoke verification against the deployed GitHub Pages build.
 *
 * Run: E2E_BROWSER_CHANNEL=chrome node tests/ux/online.mjs
 *      E2E_BASE_URL=https://.../ E2E_BROWSER_CHANNEL=chrome node tests/ux/online.mjs
 *
 * Writes docs/test-results/ux-online.txt. This complements (does not replace)
 * tests/e2e/product.mjs, which covers the full product regression online.
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.E2E_BASE_URL ?? 'https://dsx875438615.github.io/MemoryStamp-Trae/'
const RESULTS_DIR = path.resolve('docs/test-results')
fs.mkdirSync(RESULTS_DIR, { recursive: true })

const results = []
function check(name, condition, detail = '') {
  const status = condition ? 'PASS' : 'FAIL'
  results.push({ name, status, detail })
  console.log(`${status}  ${name}${detail ? ` — ${detail}` : ''}`)
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const browser = await chromium.launch({
  headless: true,
  ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : { channel: 'chrome' }),
})
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
page.on('dialog', (dialog) => dialog.accept())
const requests = []
const badResponses = []
page.on('request', (request) => requests.push(request.url()))
page.on('response', (response) => {
  if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`)
})

try {
  const home = await page.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 60000 })
  check('ONLINE-01 线上首页返回 200 且主按钮可用', home?.status() === 200, `status=${home?.status()}`)

  const sceneCards = await Promise.all(['date', 'baby', 'travel'].map((p) => page.locator(`[data-testid="scene-card-${p}"]`).isVisible()))
  const tryButtons = await Promise.all(['try-one-example', 'try-three-examples'].map((id) => page.locator(`[data-testid="${id}"]`).isVisible()))
  check('ONLINE-02 三种场景卡片与两种示例入口在线上可见',
    sceneCards.every(Boolean) && tryButtons.every(Boolean),
    `cards=${sceneCards.filter(Boolean).length}/3; try=${tryButtons.filter(Boolean).length}/2`)

  await page.goto(`${BASE}?lang=zh-CN`, { waitUntil: 'load', timeout: 90000 })
  const zh = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    text: document.querySelector('h1')?.textContent ?? '',
  }))
  check('ONLINE-03 中文界面在线上生效且文案已本地化',
    zh.lang.startsWith('zh') && /[\u4e00-\u9fff]/.test(zh.text),
    `lang=${zh.lang}; h1=${zh.text.slice(0, 28)}`)
  await page.goto(`${BASE}?lang=en`, { waitUntil: 'load', timeout: 90000 })
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 60000 })

  await page.click('[data-testid="try-one-example"]')
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 90000 })
  await sleep(500)
  const sampleBadge = await page.locator('[data-testid="sample-badge"]').isVisible()
  const scenePanel = await page.locator('[data-testid="scene-panel"]').isVisible()
  const presetButtons = await Promise.all(['date', 'baby', 'travel'].map((p) => page.locator(`[data-testid="preset-${p}"]`).isVisible()))
  check('ONLINE-04 试用示例进入同一工作台、示例身份与场景预设可见',
    sampleBadge && scenePanel && presetButtons.every(Boolean),
    `badge=${sampleBadge}; scenePanel=${scenePanel}; presets=${presetButtons.filter(Boolean).length}/3`)

  const singleRail = await page.locator('[data-testid="photo-rail"]').count()
  const sortVisible = await page.locator('[data-testid="photo-sort"]').isVisible()
  check('ONLINE-05 单张两栏布局且排序控件可见', singleRail === 0 && sortVisible, `rail=${singleRail}; sort=${sortVisible}`)

  const more = page.locator('[data-testid="more-options"]')
  if ((await more.count()) && !(await more.evaluate((el) => el.hasAttribute('open')))) {
    await more.locator('summary').click()
  }
  const outputLang = await page.locator('[data-testid="output-lang"]').isVisible()
  check('ONLINE-06 高级设置内输出语言开关在线上可用', outputLang, `output-lang=${outputLang}`)

  const examples = ['public/examples/toddler-steps.jpg', 'public/examples/family-picnic.jpg']
  await page.setInputFiles('[data-testid="file-input"]', examples.map((p) => path.resolve(p)))
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="photo-count"]')
    return el && /\b3\b/.test(el.textContent ?? '')
  }, { timeout: 90000 })
  await sleep(500)
  const batchRail = await page.locator('[data-testid="photo-rail"]').isVisible()
  const sortStillVisible = await page.locator('[data-testid="photo-sort"]').isVisible()
  const currentButton = await page.locator('[data-testid="create-current"]').isVisible().catch(() => false)
  const zipButton = await page.locator('[data-testid="create-button"]').isVisible().catch(() => false)
  check('ONLINE-07 追加至 3 张后三栏布局、排序与双导出操作可用',
    batchRail && sortStillVisible && currentButton && zipButton,
    `rail=${batchRail}; sort=${sortStillVisible}; current=${currentButton}; zip=${zipButton}`)

  const originalToggle = await page.locator('[data-testid="preview-original-toggle"]').isVisible()
  check('ONLINE-08 原图/水印预览切换在线上可用', originalToggle, `toggle=${originalToggle}`)

  const help = await page.goto(`${BASE}how-it-works/`, { waitUntil: 'domcontentloaded' })
  const privacy = await page.goto(`${BASE}privacy/`, { waitUntil: 'domcontentloaded' })
  check('ONLINE-09 帮助页与隐私页在线上可访问', help?.status() === 200 && privacy?.status() === 200,
    `help=${help?.status()}; privacy=${privacy?.status()}`)

  const origin = new URL(BASE).origin
  const external = requests.filter((url) => !url.startsWith(origin) && !url.startsWith('blob:') && !url.startsWith('data:'))
  check('ONLINE-10 全过程仅同源请求且无资源 404/5xx', external.length === 0 && badResponses.length === 0,
    `requests=${requests.length}; external=${external.length}; bad=${badResponses.length}`)
} catch (error) {
  check('ONLINE 脚本执行异常', false, String(error?.message ?? error))
} finally {
  await browser.close()
}

const passed = results.filter((r) => r.status === 'PASS').length
const failed = results.filter((r) => r.status === 'FAIL').length
const summary = [
  `MemoryStamp CR-004 online smoke — ${new Date().toISOString()}`,
  `Base: ${BASE}`,
  `Result: ${passed} PASS / ${failed} FAIL (total ${results.length})`,
  '',
  ...results.map((r) => `${r.status}  ${r.name}${r.detail ? ` — ${r.detail}` : ''}`),
]
fs.writeFileSync(path.join(RESULTS_DIR, 'ux-online.txt'), `${summary.join('\n')}\n`)
console.log(`\n${passed} PASS / ${failed} FAIL (${results.length} checks).`)
if (failed) process.exitCode = 1
