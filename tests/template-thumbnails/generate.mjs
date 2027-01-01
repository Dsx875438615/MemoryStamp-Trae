import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const PORT = 4191
const BASE = `http://127.0.0.1:${PORT}/`
const ROOT = process.cwd()
const OUTPUT = path.resolve('public/template-thumbnails')
const EVIDENCE = path.resolve(process.env.THUMBNAIL_EVIDENCE_DIR ?? 'docs/test-results/a4-thumbnails')
const IDS = ['signature', 'gallery', 'instant', 'diary', 'cinema', 'milestone', 'postcard', 'retro']
const LANGUAGES = ['en', 'zh-CN']
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex')

fs.mkdirSync(OUTPUT, { recursive: true })
fs.mkdirSync(EVIDENCE, { recursive: true })
const manifestPath = path.join(OUTPUT, 'manifest.json')
let oldManifest = { assets: [] }
if (fs.existsSync(manifestPath)) {
  oldManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const owned = new Set((oldManifest.assets ?? []).map((asset) => asset.file).concat(['manifest.json']))
  const unknown = fs.readdirSync(OUTPUT).filter((file) => !owned.has(file))
  if (unknown.length) throw new Error(`Refusing to overwrite unregistered thumbnail files: ${unknown.join(', ')}`)
}

let server
let browser
try {
  server = spawn(process.execPath, [path.resolve('node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  })
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    await sleep(200)
    try { ready = (await fetch(`${BASE}tests/template-thumbnails/sample.html`)).ok } catch {}
    if (ready) break
  }
  if (!ready) throw new Error('Local Vite harness failed to start at 127.0.0.1')
  browser = await chromium.launch({ headless: true, ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}) })
  const page = await browser.newPage()
  await page.goto(`${BASE}tests/template-thumbnails/sample.html`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => document.querySelector('#status')?.textContent?.startsWith('Ready'))
  const render = async (template, language, kind) => page.evaluate(async (request) => {
    const fn = window.renderMemoryStampTemplateSample
    if (!fn) throw new Error('Production renderer harness is unavailable')
    return fn(request)
  }, { template, language, kind })
  const records = []
  const byLanguage = { en: [], 'zh-CN': [] }
  const renderedSamples = new Map()

  for (const language of LANGUAGES) {
    for (const template of IDS) {
      const sample = await render(template, language, 'thumbnail')
      const bytes = Buffer.from(sample.dataUrl.split(',')[1], 'base64')
      const file = `${template}-${language}.jpg`
      fs.writeFileSync(path.join(OUTPUT, file), bytes)
      const record = {
        templateId: template,
        outputLanguage: language,
        file,
        exampleInput: {
          date: '2026-06-18',
          location: language === 'en' ? 'Kyoto, Japan' : '日本京都',
          nickname: language === 'en' ? 'Mia' : '米娅',
          note: language === 'en' ? 'Our first summer in Kyoto' : '京都的第一个夏天',
          babyBirthDate: '2025-03-14',
          enabledFields: Object.entries(sample.settings).filter(([key, enabled]) => key.startsWith('show') && enabled).map(([key]) => key),
        },
        sourceRenderSize: sample.sourceSize,
        outputSize: sample.outputSize,
        resourceBytes: bytes.length,
        sha256: sha256(bytes),
        preparedFontFamilies: sample.preparedFonts,
        productionGroups: sample.groups,
      }
      records.push(record)
      byLanguage[language].push({ id: template, language, url: `/template-thumbnails/${file}` })
      renderedSamples.set(`${template}-${language}`, sample)
    }
  }

  const highres = []
  for (const language of LANGUAGES) {
    for (const template of ['instant', 'gallery', 'diary']) {
      const sample = await render(template, language, 'highres')
      const file = `${template}-${language}-highres.jpg`
      const bytes = Buffer.from(sample.dataUrl.split(',')[1], 'base64')
      fs.writeFileSync(path.join(EVIDENCE, file), bytes)
      highres.push({ template, language, file, bytes: bytes.length, width: sample.outputSize.width, height: sample.outputSize.height, sha256: sha256(bytes), groups: sample.groups, fonts: sample.preparedFonts })
    }
  }

  const proofs = await page.evaluate(async (args) => {
    const compose = window.composeMemoryStampThumbnailProof
    if (!compose) throw new Error('Proof compositor is unavailable')
    return {
      overview: await compose({ files: args.overview, output: 'overview' }),
      footer: await compose({ files: args.highres, output: 'highres' }),
    }
  }, {
    overview: [...byLanguage.en, ...byLanguage['zh-CN']],
    highres: highres.map((sample) => ({ id: sample.template, language: sample.language, url: 'data:image/jpeg;base64,' + fs.readFileSync(path.join(EVIDENCE, sample.file)).toString('base64') })),
  })
  fs.writeFileSync(path.join(EVIDENCE, 'thumbnail-overview-en-zh.jpg'), Buffer.from(proofs.overview.split(',')[1], 'base64'))
  fs.writeFileSync(path.join(EVIDENCE, 'd5-footer-highres-en-zh.jpg'), Buffer.from(proofs.footer.split(',')[1], 'base64'))

  const manifest = {
    schemaVersion: 1,
    renderer: 'src/features/render/renderStamp.ts + resolveStampContent + D5 prepareTemplateFonts',
    renderCommit: (await import('node:child_process')).execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    browser: { channel: process.env.E2E_BROWSER_CHANNEL ?? 'Playwright Chromium', version: browser.version() },
    nodeVersion: process.version,
    generatedAt: new Date().toISOString(),
    syntheticSample: true,
    assets: records,
    perLanguageBytes: Object.fromEntries(LANGUAGES.map((language) => [language, records.filter((record) => record.outputLanguage === language).reduce((sum, record) => sum + record.resourceBytes, 0)])),
    highresEvidence: highres,
  }
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  fs.writeFileSync(path.join(EVIDENCE, 'generation-report.json'), `${JSON.stringify({ ...manifest, overview: 'thumbnail-overview-en-zh.jpg', footerComparison: 'd5-footer-highres-en-zh.jpg' }, null, 2)}\n`)

  const html = `<!doctype html><meta charset="utf-8"><title>D6 real template thumbnails</title><style>body{font:16px system-ui;background:#eee;margin:24px}section{display:grid;grid-template-columns:repeat(4,minmax(150px,1fr));gap:16px}figure{background:white;padding:12px;margin:0}img{height:280px;width:100%;object-fit:contain}figcaption{font-weight:600;margin-bottom:8px}@media(max-width:700px){section{grid-template-columns:repeat(2,minmax(130px,1fr))}}</style><h1>Production rendered template thumbnails · English and Chinese</h1><section>${records.map((record) => `<figure><figcaption>${record.templateId} · ${record.outputLanguage} · ${record.resourceBytes.toLocaleString()} B</figcaption><img src="${path.relative(EVIDENCE, OUTPUT).replaceAll('\\', '/')}/${record.file}" alt="${record.templateId} ${record.outputLanguage}"></figure>`).join('')}</section><h2>D5 high resolution samples</h2><section>${highres.map((sample) => `<figure><figcaption>${sample.template} · ${sample.language} · ${sample.width}×${sample.height}</figcaption><img src="${sample.file}" alt="${sample.template} ${sample.language} high resolution"></figure>`).join('')}</section>`
  fs.writeFileSync(path.join(EVIDENCE, 'index.html'), html)
  console.log(JSON.stringify({ assets: records.length, enBytes: manifest.perLanguageBytes.en, zhBytes: manifest.perLanguageBytes['zh-CN'], highres: highres.length, evidence: EVIDENCE }, null, 2))
} finally {
  await browser?.close().catch(() => {})
  server?.kill('SIGTERM')
}
