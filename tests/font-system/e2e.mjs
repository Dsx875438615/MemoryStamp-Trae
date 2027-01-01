/** D5 self-hosted font loading and final JPEG samples (local synthetic image only). */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:4178/'
const OUT = path.resolve(process.env.FONT_E2E_OUT_DIR ?? 'docs/test-results/d5-font-system-20261205-final')
const WRITE_SAMPLES = process.env.FONT_E2E_WRITE_SAMPLES !== '0'
const TEMPLATE_IDS = ['signature', 'gallery', 'instant', 'diary', 'cinema', 'milestone', 'postcard', 'retro']
const COMPARE_IDS = ['instant', 'diary', 'gallery']
const API = 'runMemoryStampFontSample'
if (fs.existsSync(OUT)) {
  const previousReport = path.join(OUT, 'font-e2e-results.json')
  if (!fs.existsSync(previousReport)) throw new Error(`Refusing to overwrite unrelated evidence: ${OUT}`)
  const previous = JSON.parse(fs.readFileSync(previousReport, 'utf8'))
  if (previous.checks.every((result) => result.pass)) throw new Error(`Refusing to overwrite passing font evidence: ${OUT}`)
  fs.copyFileSync(previousReport, path.join(OUT, 'font-e2e-results-first-attempt.json'))
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const testResults = []
const check = (name, pass, detail = '') => {
  testResults.push({ name, pass: !!pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}
const toBuffer = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')

async function startServer() {
  try {
    const response = await fetch(`${BASE}tests/font-system/sample.html`)
    if (response.ok) return null
  } catch {}
  const child = spawn(process.execPath, [path.resolve('node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4178', '--strictPort'], {
    cwd: process.cwd(), stdio: 'ignore',
  })
  for (let index = 0; index < 80; index++) {
    await sleep(250)
    try {
      if ((await fetch(`${BASE}tests/font-system/sample.html`)).ok) return child
    } catch {}
  }
  child.kill('SIGTERM')
  throw new Error('Local Vite test server did not start.')
}

async function runSample(page, input) {
  return page.evaluate(async ({ api, sample }) => {
    const renderer = window[api]
    if (!renderer) throw new Error('Font sample renderer was not initialized.')
    return renderer(sample)
  }, { api: API, sample: input })
}

async function writeSample(name, result) {
  const buffer = toBuffer(result.dataUrl)
  if (WRITE_SAMPLES) fs.writeFileSync(path.join(OUT, name), buffer)
  return { path: WRITE_SAMPLES ? name : null, bytes: buffer.length, width: result.width, height: result.height, sampleWritten: WRITE_SAMPLES }
}

async function compose(page, items, width, rowHeight, title) {
  return page.evaluate(async ({ items, width, rowHeight, title }) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = rowHeight * items.length
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#f4f1eb'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.font = '600 22px system-ui'
    ctx.fillStyle = '#202124'
    for (let index = 0; index < items.length; index++) {
      const item = items[index]
      const y = index * rowHeight
      ctx.fillText(`${title} · ${item.label}`, 20, y + 28)
      const image = await createImageBitmap(await (await fetch(item.url)).blob())
      const scale = Math.min((width - 40) / image.width, (rowHeight - 42) / image.height)
      const w = Math.round(image.width * scale), h = Math.round(image.height * scale)
      ctx.drawImage(image, Math.round((width - w) / 2), y + 36, w, h)
      image.close()
    }
    return canvas.toDataURL('image/jpeg', 0.9)
  }, { items, width, rowHeight, title })
}

let server
const browser = await chromium.launch({ headless: true, ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}) })
const outputs = []
const networkByTemplate = {}
const allRequests = []
try {
  server = await startServer()
  fs.mkdirSync(OUT, { recursive: true })

  // The unprepared pass runs in a fresh context, before any font CSS or face is loaded.
  const beforeContext = await browser.newContext()
  const beforePage = await beforeContext.newPage()
  await beforePage.goto(`${BASE}tests/font-system/sample.html`)
  await beforePage.waitForFunction((api) => typeof window[api] === 'function', API)
  const before = {}
  for (const id of COMPARE_IDS) for (const language of ['en', 'zh-CN']) {
    const key = `${id}-${language}`
    const result = await runSample(beforePage, { template: id, language, scenario: 'normal', prepareFonts: false, orientation: 'landscape' })
    before[key] = result
    outputs.push(await writeSample(`before-${key}.jpg`, result))
  }
  await beforeContext.close()

  const after = {}
  for (const id of TEMPLATE_IDS) {
    const context = await browser.newContext()
    const page = await context.newPage()
    page.on('pageerror', (error) => console.error(`PAGE ERROR ${id}: ${error.stack ?? error}`))
    console.log(`OPEN ${id}`)
    const responses = []
    const requests = []
    const responseTasks = []
    page.on('request', (request) => {
      if (request.url().endsWith('.woff2')) requests.push({ url: request.url(), origin: new URL(request.url()).origin })
    })
    page.on('response', (response) => {
      if (!response.url().endsWith('.woff2')) return
      responseTasks.push((async () => {
        await response.finished()
        const [body, sizes] = await Promise.all([
          response.body().catch(() => Buffer.alloc(0)),
          response.request().sizes().catch(() => null),
        ])
        responses.push({
          url: response.url(),
          status: response.status(),
          responseBodyBytes: body.length,
          contentLengthBytes: Number(response.headers()['content-length']) || null,
          playwrightResponseBodyBytes: sizes?.responseBodySize ?? null,
        })
      })())
    })
    await page.goto(`${BASE}tests/font-system/sample.html`)
    await page.waitForFunction((api) => typeof window[api] === 'function', API, { timeout: 90000 })

    for (const language of ['en', 'zh-CN']) {
      const key = `${id}-${language}`
      const result = await runSample(page, { template: id, language, scenario: 'normal', prepareFonts: true, orientation: 'landscape' })
      after[key] = result
      outputs.push(await writeSample(`${key}.jpg`, result))
      const relevant = result.preparedFonts.map((font) => font.family)
      check(`${id}/${language} prepared matching local font faces`, id === 'retro' ? relevant.length === 0 : relevant.length > 0, JSON.stringify(relevant))
      check(`${id}/${language} loaded CSS faces report requested style`, result.preparedFonts.every((font) =>
        font.faces.length > 0 && font.faces.every((face) => face.status === 'loaded' && face.family.replaceAll('"', '') === font.family && face.style === font.style)),
      JSON.stringify(result.preparedFonts.map(({ family, weight, style, faces }) => ({ family, requestedWeight: weight, style, faces }))))
      check(`${id}/${language} reports exact versus nearest available weight honestly`, result.preparedFonts.every((font) =>
        font.faces.every((face) => face.weightResolution === (font.weight >= Number(face.weight.split(' ')[0]) && font.weight <= Number(face.weight.split(' ').at(-1)) ? 'exact' : 'nearest-available'))),
      JSON.stringify(result.preparedFonts.map(({ family, weight, faces }) => ({ family, requestedWeight: weight, actualFaceWeights: [...new Set(faces.map((face) => face.weight))], resolution: [...new Set(faces.map((face) => face.weightResolution))] }))))
      if (language === 'zh-CN' && id !== 'retro') {
        check(`${id} Chinese sample prepared a CJK font family`, relevant.includes(id === 'gallery' || id === 'diary' ? 'Noto Serif SC' : 'Noto Sans SC'), JSON.stringify(relevant))
        if (id === 'instant') check('Instant Chinese date loads upright Latin digits and CJK glyphs',
          result.preparedFonts.some((font) => font.family === 'Lato' && font.style === 'normal') && !result.preparedFonts.some((font) => font.family === 'Comic Neue') && result.preparedFonts.some((font) => font.family === 'Noto Sans SC' && font.faces.some((face) => face.status === 'loaded')),
          JSON.stringify(result.preparedFonts.map(({ family, style, faces }) => ({ family, style, faces: faces.map((face) => ({ weight: face.weight, status: face.status })) }))))
        if (id === 'diary') check('Diary Chinese serif primary and sans secondary CJK faces loaded',
          result.preparedFonts.some((font) => font.family === 'Noto Serif SC' && font.faces.some((face) => face.status === 'loaded')) && result.preparedFonts.some((font) => font.family === 'Noto Sans SC' && font.faces.some((face) => face.status === 'loaded')),
          JSON.stringify(result.preparedFonts.map(({ family, faces }) => ({ family, faces: faces.map((face) => ({ weight: face.weight, style: face.style, status: face.status })) }))))
      }
      if (language === 'en') check(`${id} English sample did not load a CJK font`, !relevant.some((family) => family.endsWith('SC')), JSON.stringify(relevant))
      check(`${id}/${language} Canvas rendered JPEG`, result.dataUrl.startsWith('data:image/jpeg;base64,') && result.width > 0 && result.height > 0)
    }

    if (['instant', 'diary', 'gallery'].includes(id)) {
      const highres = await runSample(page, { template: id, language: 'zh-CN', scenario: 'highres', prepareFonts: true, orientation: 'portrait' })
      outputs.push(await writeSample(`highres-${id}-zh-CN.jpg`, highres))
    }
    if (id === 'instant' || id === 'diary') {
      for (const language of ['en', 'zh-CN']) {
        const mixed = await runSample(page, { template: id, language, scenario: 'mixed-long', prepareFonts: true, orientation: 'portrait' })
        outputs.push(await writeSample(`mixed-long-${id}-${language}.jpg`, mixed))
        if (id === 'instant') check(`Instant ${language} note loads the handwritten primary face before Canvas render`,
          mixed.preparedFonts.some((font) => font.family === 'Comic Neue' && font.style === 'italic' && font.faces.some((face) => face.status === 'loaded')) &&
          (language === 'en' || mixed.preparedFonts.some((font) => font.family === 'Noto Sans SC' && font.faces.some((face) => face.status === 'loaded'))),
          JSON.stringify(mixed.preparedFonts.map(({ family, style, faces }) => ({ family, style, loaded: faces.some((face) => face.status === 'loaded') }))))
      }
    }
    await Promise.all(responseTasks)
    const timingEntries = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter((entry) => entry.name.endsWith('.woff2'))
      .map((entry) => {
        const resource = entry
        return {
          url: resource.name,
          transferSizeBytes: resource.transferSize,
          encodedBodyBytes: resource.encodedBodySize,
          decodedBodyBytes: resource.decodedBodySize,
          cacheHit: resource.transferSize === 0 && resource.decodedBodySize > 0,
        }
      }))
    const timingByUrl = new Map(timingEntries.map((entry) => [entry.url, entry]))
    const responsesWithTiming = responses.map((response) => ({ ...response, ...(timingByUrl.get(response.url) ?? {}) }))
    const uniqueUrls = new Set(requests.map((request) => request.url))
    const sameOrigin = requests.every((request) => request.origin === new URL(BASE).origin)
    const successful = responsesWithTiming.length === requests.length && responsesWithTiming.every((response) =>
      response.status === 200 && response.responseBodyBytes > 0 &&
      response.contentLengthBytes === response.responseBodyBytes &&
      response.playwrightResponseBodyBytes === response.responseBodyBytes &&
      (response.transferSizeBytes > 0 || response.cacheHit))
    const responseBodyBytes = responsesWithTiming.reduce((sum, response) => sum + response.responseBodyBytes, 0)
    const networkTransferBytes = responsesWithTiming.reduce((sum, response) => sum + (response.transferSizeBytes ?? 0), 0)
    const cacheHits = responsesWithTiming.filter((response) => response.cacheHit).length
    check(`${id} requests only same-origin font assets`, sameOrigin, `${requests.length} requests`)
    check(`${id} font responses are fully collected, same-origin and have no duplicates`, successful && uniqueUrls.size === requests.length,
      `${uniqueUrls.size} unique files; response bodies ${responseBodyBytes} B; browser transfer ${networkTransferBytes} B; cache hits ${cacheHits}`)
    if (id === 'retro') check('Retro performs no ordinary font request', requests.length === 0 && responses.length === 0)
    networkByTemplate[id] = {
      requestCount: requests.length,
      uniqueCount: uniqueUrls.size,
      responseBodyBytes,
      networkTransferBytes,
      encodedBodyBytes: responsesWithTiming.reduce((sum, response) => sum + (response.encodedBodyBytes ?? 0), 0),
      cacheHitCount: cacheHits,
      statistics: {
        responseBodyBytes: 'Sum of completed Playwright response.body() lengths; response collection is awaited before aggregation.',
        networkTransferBytes: 'Sum of PerformanceResourceTiming.transferSize; includes response headers when transferred and is zero for browser cache hits.',
        encodedBodyBytes: 'Sum of PerformanceResourceTiming.encodedBodySize.',
      },
      requests,
      responses: responsesWithTiming,
    }
    allRequests.push(...requests)
    await context.close()
  }

  const delayContext = await browser.newContext()
  const delayedPage = await delayContext.newPage()
  let delayedResponses = 0
  await delayedPage.route('**/*.woff2', async (route) => {
    delayedResponses++
    await sleep(700)
    await route.continue()
  })
  await delayedPage.goto(`${BASE}tests/font-system/sample.html`)
  await delayedPage.waitForFunction((api) => typeof window[api] === 'function', API)
  const delayed = await runSample(delayedPage, { template: 'gallery', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape' })
  check('delayed font request waits before Canvas render', delayedResponses > 0 && delayed.elapsedMs >= 650, `${delayed.elapsedMs.toFixed(0)} ms / ${delayedResponses} requests`)
  await delayContext.close()

  const failureContext = await browser.newContext()
  const failurePage = await failureContext.newPage()
  await failurePage.route('**/*.woff2', (route) => route.abort())
  await failurePage.goto(`${BASE}tests/font-system/sample.html`)
  await failurePage.waitForFunction((api) => typeof window[api] === 'function', API)
  const failedLoad = await failurePage.evaluate(async (api) => {
    try {
      await window[api]({ template: 'signature', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape' })
      return ''
    } catch (error) { return String(error) }
  }, API)
  check('font load failure is explicit and does not silently render with fallback', failedLoad.includes('Lato font could not be prepared'), failedLoad)
  await failurePage.unroute('**/*.woff2')
  await failurePage.reload()
  await failurePage.waitForFunction((api) => typeof window[api] === 'function', API)
  const recoveredLoad = await failurePage.evaluate(async (api) => {
    try {
      const result = await window[api]({ template: 'signature', language: 'en', scenario: 'normal', prepareFonts: true, orientation: 'landscape' })
      return result.dataUrl.startsWith('data:image/jpeg;base64,') && result.preparedFonts.some((font) => font.family === 'Lato' && font.faces.some((face) => face.status === 'loaded'))
    } catch { return false }
  }, API)
  check('font loader recovers and renders after reload following a failed request', recoveredLoad)
  await failureContext.close()

  const beforeAfterItems = []
  for (const id of COMPARE_IDS) for (const language of ['en', 'zh-CN']) {
    beforeAfterItems.push({ label: `${id} ${language} · system fallback`, url: before[`${id}-${language}`].dataUrl })
    beforeAfterItems.push({ label: `${id} ${language} · self-hosted`, url: after[`${id}-${language}`].dataUrl })
  }
  const compareContext = await browser.newContext()
  const comparePage = await compareContext.newPage()
  await comparePage.goto(`${BASE}tests/font-system/sample.html`)
  const comparison = await compose(comparePage, beforeAfterItems, 1600, 330, 'Font loading comparison')
  if (WRITE_SAMPLES) fs.writeFileSync(path.join(OUT, 'comparison-font-fallback-vs-self-hosted.jpg'), toBuffer(comparison))
  const bilingualItems = TEMPLATE_IDS.flatMap((id) => [
    { label: `${id} · English`, url: after[`${id}-en`].dataUrl },
    { label: `${id} · 中文`, url: after[`${id}-zh-CN`].dataUrl },
  ])
  const bilingual = await compose(comparePage, bilingualItems, 1600, 330, 'D5 bilingual templates')
  if (WRITE_SAMPLES) fs.writeFileSync(path.join(OUT, 'comparison-en-zh-templates.jpg'), toBuffer(bilingual))
  await compareContext.close()

  check('all eight templates have English and Chinese final JPEGs', Object.keys(after).length === 16, `${Object.keys(after).length}/16`)
  check('all font requests remain same-origin', allRequests.every((request) => request.origin === new URL(BASE).origin))
  const manifest = {
    generatedAt: new Date().toISOString(),
    browser: browser.version(),
    node: process.version,
    runtime: 'Windows local Vite development server at 127.0.0.1; production renderer source modules; synthetic image only',
    outputs,
    networkByTemplate,
    checks: testResults,
  }
  const reportPath = process.env.FONT_E2E_REPORT_PATH ? path.resolve(process.env.FONT_E2E_REPORT_PATH) : path.join(OUT, 'font-e2e-results.json')
  fs.mkdirSync(path.dirname(reportPath), { recursive: true })
  fs.writeFileSync(reportPath, JSON.stringify(manifest, null, 2))
  if (WRITE_SAMPLES) fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MemoryStamp D5 字体验收</title><style>body{font:16px system-ui;margin:2rem;background:#f4f1eb;color:#202124}h1{font-size:1.5rem}p{max-width:70rem}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:1rem}figure{margin:0;padding:.6rem;background:white;border-radius:.5rem}figcaption{font-size:.9rem;margin:.2rem 0 .5rem}img{width:100%;height:auto;display:block}a{color:inherit}</style><h1>MemoryStamp D5 字体验收</h1><p>JPEG 由项目正式 Canvas 渲染模块生成，底图为合成测试素材（未使用真实用户照片）。页面包含八模板英中样本、字体加载前后对照、长文本与高清样本。资源网络与浏览器结果见 <a href="font-e2e-results.json">font-e2e-results.json</a>。</p><h2>中英文模板</h2><section>${TEMPLATE_IDS.flatMap((id) => ['en', 'zh-CN'].map((lang) => `<figure><figcaption>${id} · ${lang}</figcaption><img loading="lazy" src="${id}-${lang}.jpg" alt="${id} ${lang}"></figure>`)).join('')}</section><h2>字体加载前后对照</h2><img src="comparison-font-fallback-vs-self-hosted.jpg" alt="Fallback and self-hosted fonts comparison"><h2>高清、混合语言及长文本</h2><section>${outputs.filter((output) => output.path?.startsWith('highres-') || output.path?.startsWith('mixed-long-')).map((output) => `<figure><figcaption>${output.path}</figcaption><img loading="lazy" src="${output.path}" alt="${output.path}"></figure>`).join('')}</section><h2>总览对照</h2><img src="comparison-en-zh-templates.jpg" alt="English and Chinese template comparison"></html>`)
  const failures = testResults.filter((result) => !result.pass)
  console.log(`${testResults.length - failures.length}/${testResults.length} D5 browser checks passed; ${WRITE_SAMPLES ? `${outputs.length + 2} JPEG samples saved` : `${outputs.length + 2} JPEG samples rendered without saving`}; report: ${reportPath}`)
  if (failures.length) process.exitCode = 1
} finally {
  await browser.close()
  server?.kill('SIGTERM')
}
