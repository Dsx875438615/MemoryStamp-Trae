/** A2.1 / VIS-05 real Canvas regression, independent of the UI build. Uses existing TypeScript and Playwright.
 *  Run: node tests/template/visual-render.mjs [--baseline=path/to/old/repo] [--out=path/to/new/evidence]
 *  Optional E2E_BROWSER_CHANNEL=chrome (same as the other E2E scripts).
 */
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { chromium } from 'playwright'

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const i = a.indexOf('=')
  if (i < 0) throw new Error(`Expected --key=value: ${a}`)
  return [a.slice(2, i), a.slice(i + 1)]
}))
const out = path.resolve(args.out ?? `docs/test-results/a21-visual-${new Date().toISOString().replace(/[:.]/g, '-')}`)
if (fs.existsSync(out)) throw new Error(`Evidence directory already exists: ${out}`)
const modulePaths = {
  layout: 'src/features/render/layout.ts',
  orientation: 'src/features/render/orientation.ts',
  templates: 'src/features/render/templates.ts',
  exifDate: 'src/utils/exifDate.ts',
  renderStamp: 'src/features/render/renderStamp.ts',
}
const modules = Object.keys(modulePaths)
function readModules(root) {
  return Object.fromEntries(modules.map(name => {
    const source = fs.readFileSync(path.join(root, modulePaths[name]), 'utf8')
    return [name, ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText]
  }))
}
const payload = {
  mods: { after: readModules(process.cwd()), before: args.baseline ? readModules(path.resolve(args.baseline)) : null },
  check: fs.readFileSync(new URL('./visual-render-checks.mjs', import.meta.url), 'utf8'),
}
const browser = await chromium.launch({ headless: true, ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}) })
try {
  const page = await browser.newPage()
  await page.setContent('<!doctype html><meta charset=utf-8>')
  const result = await page.evaluate(async ({ mods, check }) => {
    const make = source => {
      const urls = {}
      for (const name of ['layout', 'orientation', 'templates', 'exifDate', 'renderStamp']) {
        const code = source[name]
          .replace(/from ['"]\.\/(\w+)(?:\.js)?['"]/g, (_, m) => `from '${urls[m]}'`)
          .replace(/from ['"]@\/utils\/exifDate['"]/g, `from '${urls.exifDate}'`)
        urls[name] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      }
      return urls
    }
    const tester = await import(URL.createObjectURL(new Blob([check], { type: 'text/javascript' })))
    return tester.runVisualChecks(make(mods.after), mods.before ? make(mods.before) : null, true)
  }, payload)
  fs.mkdirSync(out, { recursive: true })
  const { samples, ...evidence } = result
  for (const [name, data] of Object.entries(samples)) fs.writeFileSync(path.join(out, name), Buffer.from(data, 'base64'))
  evidence.browser = browser.version()
  evidence.node = process.version
  fs.writeFileSync(path.join(out, 'visual-render-results.json'), JSON.stringify(evidence, null, 2))
  const templates = ['signature','gallery','instant','diary','cinema','milestone','postcard','retro']
  const cards = templates.flatMap(id => ['en','zh-CN'].flatMap(lang => ['landscape','portrait'].flatMap(orientation => ['normal','long'].map(mode => {
    const file = `${id}-${lang}-${orientation}-${mode}-after.jpg`
    return `<figure><figcaption>${id} · ${lang} · ${orientation} · ${mode}</figcaption><a href="${file}"><img loading="lazy" src="${file}" alt="${id} ${lang} ${orientation} ${mode}"></a></figure>`
  })))).join('\n')
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MemoryStamp A2.1 模板视觉验收样本</title><style>body{font:16px system-ui;margin:2rem;background:#f5f3ef;color:#202124}h1{font-size:1.6rem}p{max-width:70rem}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:1rem}figure{margin:0;padding:.6rem;background:white;border-radius:.5rem}figcaption{font-size:.9rem;margin:.2rem 0 .5rem}img{width:100%;height:auto;display:block}a{color:inherit}</style><h1>MemoryStamp A2.1 模板视觉验收样本</h1><p>由当前项目生产渲染模块直接绘制并编码为 JPEG；合成测试照片。对应专项结果见 <a href="visual-render-results.json">visual-render-results.json</a>。中英文横版对照：<a href="comparison-en-zh-templates.jpg">comparison-en-zh-templates.jpg</a>。</p><section>${cards}</section></html>`)
  const failed = result.results.filter(r => !r.pass)
  for (const r of failed) console.error('FAIL', r.name, r.detail)
  console.log(`${result.results.length - failed.length}/${result.results.length} real Canvas checks passed; evidence: ${out}`)
  if (failed.length) process.exitCode = 1
} finally { await browser.close() }
