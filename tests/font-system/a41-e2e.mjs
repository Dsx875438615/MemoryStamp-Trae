/**
 * A4.1 — 字体角色一致性与字符覆盖边界验收（Linux Chromium，冷缓存）。
 *
 * 每个用例使用全新 browser context（冷缓存、无跨模板字体缓存），通过正式
 * prepareTemplateFonts + renderStampedPhoto 验证：
 *   - 字体准备与实际 Canvas 绘制使用同一套角色/family/weight
 *   - 首次冷缓存即准备实际绘制需要的字体
 *   - 未覆盖字形走系统回退，不阻断渲染（FONT-04 B 类）
 *   - 自托管字体加载失败仍明确报错（FONT-04 A 类，单独 abort 用例）
 *   - 全部网络资源同源；Retro 零普通字体请求
 *
 * 不冒充 Windows Chrome / Safari / 真机结果。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const PORT = 4179
const BASE = `http://127.0.0.1:${PORT}/`
const OUT = path.resolve(process.env.A41_E2E_OUT_DIR ?? 'docs/test-results/a4-1-font-boundary-20261205')
const API = 'runMemoryStampFontSample'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}
const toBuffer = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')

const g = (text, role, field, extra = {}) => ({ text, role, field, ...extra })

// 辅助：在已准备字体报告中查找某个 family/weight/style 且至少有一个已加载 face。
const loadedEntry = (prepared, family, weight, style) =>
  prepared.find((f) => f.family === family && f.weight === weight && f.style === style && f.faces.some((face) => face.status === 'loaded'))
const loadedFamilies = (prepared) => [...new Set(prepared.filter((f) => f.faces.some((face) => face.status === 'loaded')).map((f) => f.family))]
const faceWeights = (prepared, family) => [...new Set(prepared.filter((f) => f.family === family).flatMap((f) => f.faces.map((face) => face.weight)))]

async function startServer() {
  try {
    if ((await fetch(`${BASE}tests/font-system/sample.html`)).ok) return null
  } catch {}
  const child = spawn(process.execPath, [path.resolve('node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: process.cwd(), stdio: 'ignore',
  })
  for (let i = 0; i < 80; i++) {
    await sleep(250)
    try {
      if ((await fetch(`${BASE}tests/font-system/sample.html`)).ok) return child
    } catch {}
  }
  child.kill('SIGTERM')
  throw new Error('Vite server did not start on ' + PORT)
}

async function coldRun(browser, input) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const requests = []
  page.on('request', (req) => {
    if (req.url().endsWith('.woff2')) requests.push({ url: req.url(), origin: new URL(req.url()).origin })
  })
  let pageError = ''
  page.on('pageerror', (err) => { pageError = String(err) })
  await page.goto(`${BASE}tests/font-system/sample.html`)
  await page.waitForFunction((api) => typeof window[api] === 'function', API, { timeout: 90000 })
  const result = await page.evaluate(async ({ api, sample }) => window[api](sample), { api: API, sample: input })
  await context.close()
  return { result, requests, pageError }
}

let server
const browser = await chromium.launch({ headless: true })
try {
  server = await startServer()
  fs.mkdirSync(OUT, { recursive: true })
  const saved = []
  const saveJpeg = (name, result) => {
    if (!result.dataUrl) return null
    const buffer = toBuffer(result.dataUrl)
    const file = `${name}.jpg`
    fs.writeFileSync(path.join(OUT, file), buffer)
    saved.push({ file, bytes: buffer.length, width: result.width, height: result.height })
    return file
  }

  // ---------- FONT-01 Instant：日期 + 备注并存 ----------
  {
    const { result, requests } = await coldRun(browser, {
      template: 'instant', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [
        g('June 18, 2026', 'primary', 'date', { calendarDate: '2026-06-18' }),
        g('Our first trip together', 'secondary', 'note'),
      ],
    })
    check('FONT-01 instant date+note renders without prepare error', !result.threw, result.threw)
    check('FONT-01 instant date+note JPEG rendered', result.dataUrl.startsWith('data:image/jpeg'), `${result.width}x${result.height}`)
    // 备注实际用 Comic Neue italic 绘制；日期被降为 secondary 实际用 Lato 绘制。
    check('FONT-01 instant date+note prepares Lato (drawn by date)', !!loadedEntry(result.preparedFonts, 'Lato', 500, 'normal'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    check('FONT-01 instant date+note prepares Comic Neue italic (drawn by note)', !!loadedEntry(result.preparedFonts, 'Comic Neue', 400, 'italic'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    check('FONT-01 instant date+note all font requests same-origin', requests.every((r) => r.origin === new URL(BASE).origin), `${requests.length} requests`)
    saveJpeg('font01-instant-date-note-en', result)
  }
  {
    const { result } = await coldRun(browser, {
      template: 'instant', language: 'zh-CN', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [
        g('2026年6月18日', 'primary', 'date', { calendarDate: '2026-06-18' }),
        g('第一次一起旅行', 'secondary', 'note'),
      ],
    })
    check('FONT-01 instant zh date+note renders without error', !result.threw, result.threw)
    check('FONT-01 instant zh date+note prepares Lato for date digits', !!loadedEntry(result.preparedFonts, 'Lato', 500, 'normal'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    check('FONT-01 instant zh date+note prepares CJK fallback', loadedFamilies(result.preparedFonts).includes('Noto Sans SC'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    saveJpeg('font01-instant-date-note-zh', result)
  }

  // ---------- FONT-02 Postcard：地点标题 600 字重 ----------
  {
    const { result, requests } = await coldRun(browser, {
      template: 'postcard', language: 'zh-CN', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [
        g('June 18, 2026', 'primary', 'date', { calendarDate: '2026-06-18' }),
        g('日本京都', 'secondary', 'location'),
      ],
    })
    check('FONT-02 postcard zh location renders without error', !result.threw, result.threw)
    // 地点标题实际以 Lato 600 绘制 → 浏览器近似加载 700 face。
    const lato600 = loadedEntry(result.preparedFonts, 'Lato', 600, 'normal')
    check('FONT-02 postcard location prepares Lato 600 (drawn title weight)', !!lato600, JSON.stringify(result.preparedFonts.map((f) => ({ family: f.family, weight: f.weight, faces: faceWeights(result.preparedFonts, f.family) }))))
    check('FONT-02 postcard location Lato 600 resolves to loaded 700 face honestly', lato600?.faces.every((face) => face.weightResolution === 'nearest-available' && face.weight === '700') ?? false, JSON.stringify(lato600?.faces))
    check('FONT-02 postcard location prepares CJK fallback', loadedFamilies(result.preparedFonts).includes('Noto Sans SC'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    check('FONT-02 postcard requests same-origin', requests.every((r) => r.origin === new URL(BASE).origin), `${requests.length}`)
    saveJpeg('font02-postcard-location-zh', result)
  }
  {
    const { result } = await coldRun(browser, {
      template: 'postcard', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [g('Kyoto, Japan', 'secondary', 'location')],
    })
    check('FONT-02 postcard en location prepares Lato 600 on cold first render', !!loadedEntry(result.preparedFonts, 'Lato', 600, 'normal'), JSON.stringify(loadedFamilies(result.preparedFonts)))
  }

  // ---------- FONT-03 Milestone：复合年龄 ----------
  const ages = [
    { label: '6-months-en', text: '6 Months' },
    { label: '1-year-en', text: '1 Year' },
    { label: 'composite-en', text: '2 Years, 4 Months, 3 Days' },
    { label: 'day0-zh', text: '第0天' },
    { label: '6-months-zh', text: '6个月' },
  ]
  for (const age of ages) {
    const { result } = await coldRun(browser, {
      template: 'milestone', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [
        g(age.text, 'primary', 'age'),
        g('June 18, 2026', 'primary', 'date', { calendarDate: '2026-06-18' }),
        g('Kyoto, Japan', 'secondary', 'location'),
      ],
    })
    check(`FONT-03 milestone age "${age.label}" renders without error`, !result.threw, result.threw)
    check(`FONT-03 milestone age "${age.label}" prepares Noto Serif 600 (number)`, !!loadedEntry(result.preparedFonts, 'Noto Serif', 600, 'normal'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    check(`FONT-03 milestone age "${age.label}" prepares Lato 400 (unit/aux)`, !!loadedEntry(result.preparedFonts, 'Lato', 400, 'normal'), JSON.stringify(loadedFamilies(result.preparedFonts)))
    if (age.label === 'composite-en') saveJpeg('font03-milestone-composite-en', result)
    if (age.label === 'day0-zh') saveJpeg('font03-milestone-day0-zh', result)
  }
  // 无年龄时日期以 milestone-secondary 600 绘制 → 需准备 Lato 600（近似 700）。
  {
    const { result } = await coldRun(browser, {
      template: 'milestone', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [g('June 18, 2026', 'primary', 'date', { calendarDate: '2026-06-18' })],
    })
    check('FONT-03 milestone no-age date prepares Lato 600 (drawn weight)', !!loadedEntry(result.preparedFonts, 'Lato', 600, 'normal'), JSON.stringify(result.preparedFonts.map((f) => ({ family: f.family, weight: f.weight }))))
    saveJpeg('font03-milestone-noage-date', result)
  }

  // ---------- FONT-04 字符覆盖与回退 ----------
  const charCases = [
    { label: 'emoji-only', template: 'instant', field: 'note', text: '🎂🎉😊' },
    { label: 'rare-han', template: 'postcard', field: 'location', text: '𠮷𰻞' },
    { label: 'mixed-cjk-emoji', template: 'instant', field: 'note', text: '宝宝一周岁啦！Happy Birthday, Mia! 🎂' },
    { label: 'accented-latin', template: 'signature', field: 'nickname', text: 'José Zoë Café' },
    { label: 'japanese-kanji', template: 'postcard', field: 'location', text: '東京' },
    { label: 'traditional', template: 'instant', field: 'note', text: '寶寶一歲啦' },
    { label: 'zwj-emoji', template: 'instant', field: 'note', text: '👨‍👩‍👧' },
    { label: 'hearts', template: 'signature', field: 'nickname', text: '❤ ❤️' },
  ]
  for (const c of charCases) {
    const { result } = await coldRun(browser, {
      template: c.template, language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [g(c.text, 'secondary', c.field)],
    })
    check(`FONT-04 "${c.label}" does not block render (no prepare throw)`, !result.threw, result.threw)
    check(`FONT-04 "${c.label}" produces a JPEG`, result.dataUrl.startsWith('data:image/jpeg'), `${result.width}x${result.height}`)
    if (['mixed-cjk-emoji', 'emoji-only', 'rare-han'].includes(c.label)) saveJpeg(`font04-${c.label}`, result)
  }

  // ---------- FONT-04 A 类：网络失败仍明确报错 ----------
  {
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.route('**/*.woff2', (route) => route.abort())
    await page.goto(`${BASE}tests/font-system/sample.html`)
    await page.waitForFunction((api) => typeof window[api] === 'function', API)
    const failed = await page.evaluate(async (api) => {
      try {
        const r = await window[api]({ template: 'signature', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape' })
        return r.threw
      } catch (e) { return String(e) }
    }, API)
    check('FONT-04 class A: self-hosted font load failure is explicit', failed.includes('could not be prepared'), failed)
    await context.close()
  }

  // ---------- Retro 零普通字体请求 + 不被 emoji note 干扰 ----------
  {
    const { result, requests } = await coldRun(browser, {
      template: 'retro', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape',
      groups: [
        g('2026-06-18', 'primary', 'date', { calendarDate: '2026-06-18' }),
        g('🎂 retro note', 'secondary', 'note'),
      ],
    })
    check('Retro renders without error', !result.threw, result.threw)
    check('Retro performs zero ordinary font requests', requests.length === 0, `${requests.length}`)
    check('Retro prepares no web fonts', result.preparedFonts.length === 0, JSON.stringify(result.preparedFonts))
    saveJpeg('retro-zero-fonts', result)
  }

  // ---------- 预览与导出一致性（同 groups，preview maxWidth vs 全尺寸） ----------
  {
    const groups = [g('June 18, 2026', 'primary', 'date', { calendarDate: '2026-06-18' }), g('Kyoto, Japan', 'secondary', 'location')]
    const full = await coldRun(browser, { template: 'signature', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape', groups })
    const preview = await coldRun(browser, { template: 'signature', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape', groups, maxWidth: 1500 })
    check('preview and full export both prepare identical font families',
      JSON.stringify(loadedFamilies(full.result.preparedFonts).sort()) === JSON.stringify(loadedFamilies(preview.result.preparedFonts).sort()),
      `full=${JSON.stringify(loadedFamilies(full.result.preparedFonts))} preview=${JSON.stringify(loadedFamilies(preview.result.preparedFonts))}`)
  }

  const failures = results.filter((r) => !r.pass)
  const report = {
    generatedAt: new Date().toISOString(),
    scope: 'A4.1 font role consistency + glyph coverage boundary',
    environment: { node: process.version, browser: browser.version(), os: 'Linux Ubuntu 24.04 (headless Chromium via Playwright)', note: 'Not Windows Chrome / Safari / iPhone / Android real-device results' },
    total: results.length,
    passed: results.length - failures.length,
    failed: failures.length,
    checks: results,
    savedSamples: saved,
  }
  fs.writeFileSync(path.join(OUT, 'a41-font-e2e-results.json'), JSON.stringify(report, null, 2))
  console.log(`\n${report.passed}/${report.total} A4.1 checks passed; ${saved.length} JPEG samples saved; report: ${path.join(OUT, 'a41-font-e2e-results.json')}`)
  if (failures.length) process.exitCode = 1
} finally {
  await browser.close()
  server?.kill('SIGTERM')
}
