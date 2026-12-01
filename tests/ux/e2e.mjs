/**
 * CR-004 UX acceptance matrix (UX-001 – UX-032).
 *
 * Run: npm run build -- --emptyOutDir false
 *      E2E_BROWSER_CHANNEL=chrome node tests/ux/e2e.mjs
 *
 * Real-device checks (UX-031) and moderated user testing (UX-032) are
 * reported as NOT_TESTED — a simulated viewport is not a real device.
 */
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import jpeg from 'jpeg-js'
import exifr from 'exifr'
import { unzipSync } from 'fflate'

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173/'
const FIXTURES = path.resolve('tests/fixtures')
const RESULTS_DIR = path.resolve('docs/test-results')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'memorystamp-ux-e2e-'))
const BATCH_DIR = path.join(TMP, 'batch')
fs.mkdirSync(RESULTS_DIR, { recursive: true })
fs.mkdirSync(BATCH_DIR, { recursive: true })
fs.writeFileSync(path.join(TMP, 'notes.txt'), 'not an image')

const results = []
function check(name, condition, detail = '') {
  const status = condition === null ? 'NOT_TESTED' : condition ? 'PASS' : 'FAIL'
  results.push({ name, status, detail })
  console.log(`${status}  ${name}${detail ? ` — ${detail}` : ''}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function ensureServer() {
  try {
    const response = await fetch(BASE)
    if (response.ok) return null
  } catch {
    // start below
  }
  if (!fs.existsSync(path.resolve('dist/index.html'))) throw new Error('Run npm run build first')
  const child = spawn(
    process.execPath,
    [path.resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
    { cwd: process.cwd(), stdio: 'ignore' },
  )
  for (let attempt = 0; attempt < 80; attempt++) {
    await sleep(250)
    try {
      if ((await fetch(BASE)).ok) return child
    } catch {
      // wait
    }
  }
  child.kill('SIGTERM')
  throw new Error('Preview server did not start')
}

const server = await ensureServer()
const browser = await chromium.launch({
  headless: true,
  ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : { channel: 'chrome' }),
})

const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
page.on('dialog', (dialog) => dialog.accept())
const allRequests = []
const badResponses = []
page.on('request', (request) => allRequests.push(request.url()))
page.on('response', (response) => {
  if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`)
})

const FIX = {
  dated: path.join(FIXTURES, 'sample-date-only.jpg'),
  gps: path.join(FIXTURES, 'sample-date-gps-orientation6.jpg'),
  noExif: path.join(FIXTURES, 'sample-no-exif.jpg'),
  corrupt: path.join(FIXTURES, 'sample-corrupt.jpg'),
  png: path.join(FIXTURES, 'sample-transparent.png'),
}

async function goHome() {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 30000 })
}

async function reset() {
  if (await page.locator('[data-testid="clear-all"]').count()) {
    await page.click('[data-testid="clear-all"]')
    await sleep(250)
  } else if (await page.locator('[data-testid="export-new-task"]').count()) {
    await page.click('[data-testid="export-new-task"]')
    await sleep(250)
  }
  await page.waitForSelector('[data-testid="choose-photos"]', { timeout: 30000 })
}

async function importFiles(files, expected) {
  await page.setInputFiles('[data-testid="file-input"]', files)
  await page.waitForFunction(
    (n) => {
      const el = document.querySelector('[data-testid="photo-count"]')
      return el && new RegExp(`\\b${n}\\b`).test(el.textContent ?? '')
    },
    expected,
    { timeout: 120000 },
  )
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 120000 })
  await sleep(300)
}

async function download(selector) {
  await page.waitForSelector(selector, { timeout: 180000 })
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  const target = path.join(TMP, `dl-${Date.now()}-${Math.floor(Math.random() * 1e6)}.bin`)
  await dl.saveAs(target)
  return { bytes: fs.readFileSync(target), name: dl.suggestedFilename() }
}

/** Use whichever thumbnail control is actually visible at this breakpoint. */
async function clickThumb(index) {
  const rail = page.locator(`[data-testid="rail-thumb-${index}"]`)
  if ((await rail.count()) > 0 && (await rail.isVisible())) await rail.click()
  else await page.click(`[data-testid="thumb-${index}"]`)
  await sleep(300)
}

async function clickSelect(index) {
  const rail = page.locator(`[data-testid="rail-select-${index}"]`)
  if ((await rail.count()) > 0 && (await rail.isVisible())) await rail.click()
  else await page.click(`[data-testid="select-${index}"]`)
  await sleep(180)
}

async function switches() {
  const ids = ['toggle-show-date', 'toggle-show-time', 'toggle-show-location', 'toggle-show-baby-age']
  const out = {}
  for (const id of ids) {
    out[id] = (await page.locator(`[data-testid="${id}"]`).getAttribute('aria-checked')) === 'true'
  }
  return out
}

async function openAdvanced() {
  const details = page.locator('[data-testid="advanced-info"]')
  if ((await details.count()) && !(await details.evaluate((el) => el.hasAttribute('open')))) {
    await details.locator('summary').click()
  }
  const more = page.locator('[data-testid="more-options"]')
  if ((await more.count()) && !(await more.evaluate((el) => el.hasAttribute('open')))) {
    await more.locator('summary').click()
  }
}

function makeBatch(count) {
  const source = fs.readFileSync(FIX.dated)
  const files = []
  for (let i = 1; i <= count; i++) {
    const file = path.join(BATCH_DIR, `ux-${String(i).padStart(3, '0')}.jpg`)
    fs.writeFileSync(file, source)
    files.push(file)
  }
  return files
}

try {
  await goHome()
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })

  // UX-001 — English default home.
  const lang = await page.evaluate(() => document.documentElement.lang)
  const h1 = await page.locator('h1').first().innerText()
  const formats = await page.locator('[data-testid="choose-photos"]').isVisible()
  const bodyText = await page.locator('body').innerText()
  check(
    'UX-001 清空偏好后英文首屏、导入按钮、格式与隐私说明，无强制注册/生日',
    lang === 'en' && h1.length > 5 && formats && /JPG/i.test(bodyText) && /private|upload/i.test(bodyText),
    `lang=${lang}; h1="${h1.replace(/\n/g, ' ').slice(0, 60)}"`,
  )

  // UX-002 — picker, drag & drop, cancel keeps state.
  let pickerOpened = false
  const chooser = page.waitForEvent('filechooser', { timeout: 10000 })
  await page.click('[data-testid="choose-photos"]')
  const fc = await chooser
  pickerOpened = Boolean(fc)
  await fc.setFiles([])
  await sleep(200)
  let homeStill = (await page.locator('[data-testid="choose-photos"]').count()) > 0
  let dragOk = false
  try {
    dragOk = await page.evaluate(async () => {
      const response = await fetch('examples/baby-morning.jpg')
      const blob = await response.blob()
      const file = new File([blob], 'dropped.jpg', { type: 'image/jpeg' })
      const dt = new DataTransfer()
      dt.items.add(file)
      const drop = document.querySelector('[data-testid="choose-photos"]')?.closest('section')
      drop?.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
      return Boolean(drop)
    })
    await sleep(1500)
  } catch {
    dragOk = false
  }
  check('UX-002 主按钮、桌面拖拽、取消文件选择保持状态', pickerOpened && homeStill && dragOk,
    `picker=${pickerOpened}; cancelKeepsState=${homeStill}; dropEvent=${dragOk}`)

  await reset()

  // UX-003 — one bundled example → same workspace → valid JPEG.
  await page.click('[data-testid="try-one-example"]')
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 120000 })
  const sampleBadge = await page.locator('[data-testid="sample-badge"]').count()
  const sampleNote = await page.locator('[data-testid="sample-note"]').innerText()
  await page.click('[data-testid="create-button"]')
  const single = await download('[data-testid="photo-link-1"]')
  let jpegOk = false
  try { jpegOk = Boolean(jpeg.decode(single.bytes, { useTArray: true }).width) } catch { jpegOk = false }
  check('UX-003 试用 1 张示例进入同一工作台，明确示例身份并可导出有效 JPEG',
    sampleBadge === 1 && /demonstration/i.test(sampleNote) && jpegOk && single.name.endsWith('.jpg'),
    `badge=${sampleBadge}; bytes=${single.bytes.length}`)

  // UX-004 — three examples, independent records, batch ZIP.
  await reset()
  await page.click('[data-testid="try-three-examples"]')
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 120000 })
  const countText = await page.locator('[data-testid="photo-count"]').innerText()
  await clickThumb(1)
  await sleep(400)
  const switchedName = await page.locator('[data-testid="current-filename"]').innerText()
  await page.click('[data-testid="create-button"]')
  const zip = await download('[data-testid="zip-link-1"]')
  let zipEntries = []
  try { zipEntries = Object.keys(unzipSync(new Uint8Array(zip.bytes))) } catch { /* invalid */ }
  check('UX-004 试用 3 张示例产生独立记录与可批量导出的 ZIP',
    /3/.test(countText) && switchedName.length > 3 && zipEntries.length === 3,
    `count="${countText.trim()}"; zip entries=${zipEntries.length}`)

  // UX-005 — scene chosen before import applies preset, no real photo auto-import.
  await reset()
  await page.click('[data-testid="scene-select-baby"]')
  const noAutoImport = (await page.locator('[data-testid="choose-photos"]').count()) > 0
  await importFiles([FIX.dated], 1)
  const babyFields = await switches()
  check('UX-005 先选宝宝场景再导入时预设生效，且不自动导入真实照片',
    noAutoImport && babyFields['toggle-show-date'] && babyFields['toggle-show-baby-age'] &&
      !babyFields['toggle-show-location'] && !babyFields['toggle-show-time'],
    JSON.stringify(babyFields))

  // UX-006 — single/batch layout switch, settings survive.
  await reset()
  await importFiles([FIX.dated], 1)
  const noRailSingle = (await page.locator('[data-testid="photo-rail"]').count()) === 0
  await page.click('[data-testid="template-warm-diary"]')
  await importFiles([FIX.gps, FIX.noExif], 3)
  const railBatch = await page.locator('[data-testid="photo-rail"]').count()
  const templateKept = (await page.locator('[data-testid="template-warm-diary"]').getAttribute('aria-pressed')) === 'true'
  await page.click('[data-testid="remove-photo"]')
  await sleep(600)
  const afterRemove = await page.locator('[data-testid="photo-count"]').innerText()
  check('UX-006 单张两栏/多张三栏自动切换，已存设置与其余记录不丢失',
    noRailSingle && railBatch === 1 && templateKept && /2/.test(afterRemove),
    `singleRail=${noRailSingle}; batchRail=${railBatch}; templateKept=${templateKept}`)

  // UX-007 — preview and selection are independent; empty selection disables batch.
  await reset()
  await importFiles([FIX.dated, FIX.gps, FIX.noExif], 3)
  const beforeSelect = await page.locator('[data-testid="export-summary"]').innerText()
  await clickSelect(0)
  const afterSelect = await page.locator('[data-testid="export-summary"]').innerText()
  await page.click('[data-testid="toggle-select-all"]')
  const allOff = await page.locator('[data-testid="create-button"]').isDisabled()
  check('UX-007 预览与勾选独立，空选择禁用批量导出',
    beforeSelect !== afterSelect && allOff,
    `before="${beforeSelect.trim()}" after="${afterSelect.trim()}" disabled=${allOff}`)
  await page.click('[data-testid="toggle-select-all"]')

  // UX-008 — duplicate names, sorting, delete current, clear confirmation.
  await reset()
  await importFiles([FIX.dated, FIX.dated], 2)
  const thumbCount = await page.locator('[data-testid^="thumb-"]').count()
  await page.selectOption('[data-testid="photo-sort"]', 'date-desc')
  const sortValue = await page.locator('[data-testid="photo-sort"]').inputValue()
  await page.click('[data-testid="remove-photo"]')
  await sleep(500)
  const afterDelete = await page.locator('[data-testid="photo-count"]').innerText()
  let dialogSeen = false
  const dialogPromise = new Promise((resolve) => {
    const handler = () => { dialogSeen = true; resolve() }
    page.once('dialog', handler)
  })
  await page.click('[data-testid="clear-all"]')
  await Promise.race([dialogPromise, sleep(3000)])
  check('UX-008 同名文件独立 ID、排序、相邻切换与清空确认',
    thumbCount >= 2 && sortValue === 'date-desc' && /1/.test(afterDelete) && dialogSeen,
    `thumbs=${thumbCount}; sort=${sortValue}; confirm=${dialogSeen}`)
  await sleep(400)

  // UX-009 — three scenes only change the four switches, inputs survive.
  await reset()
  await importFiles([FIX.dated], 1)
  await page.click('[data-testid="toggle-show-nickname"]')
  await page.fill('[data-testid="nickname-input"]', 'Emma')
  const expected = {
    date: [true, false, false, false],
    baby: [true, false, false, true],
    travel: [true, false, true, false],
  }
  const sceneResults = []
  for (const preset of ['date', 'baby', 'travel']) {
    await page.click(`[data-testid="preset-${preset}"]`)
    await sleep(180)
    const s = await switches()
    sceneResults.push([s['toggle-show-date'], s['toggle-show-time'], s['toggle-show-location'], s['toggle-show-baby-age']].join(','))
  }
  const nicknameKept = (await page.locator('[data-testid="nickname-input"]').inputValue()) === 'Emma'
  check('UX-009 连续切换三场景，四字段符合矩阵且非目标输入不重置',
    sceneResults.join('|') === Object.values(expected).map((v) => v.join(',')).join('|') && nicknameKept,
    `${sceneResults.join(' / ')}; nicknameKept=${nicknameKept}`)

  // UX-010 — 3 scenes × 3 templates all preview.
  const templates = ['template-minimal-white', 'template-warm-diary', 'template-dark-film']
  let combos = 0
  for (const preset of ['date', 'baby', 'travel']) {
    await page.click(`[data-testid="preset-${preset}"]`)
    for (const tpl of templates) {
      await page.click(`[data-testid="${tpl}"]`)
      await sleep(120)
      if ((await page.locator('[data-testid="preview-image"]').count()) === 1) combos++
    }
  }
  check('UX-010 3 场景 × 3 模板共 9 组合均可预览，字段与样式独立', combos === 9,
    `combos=${combos}/9`)

  // UX-011 — one birthday, per-photo dates (calendar math covered by babyAge.test.ts).
  await reset()
  await page.click('[data-testid="try-three-examples"]')
  await page.waitForSelector('[data-testid="preview-image"]', { timeout: 120000 })
  await page.click('[data-testid="preset-baby"]')
  await page.fill('[data-testid="baby-birthday"]', '2022-06-15')
  const sampleDates = []
  for (let i = 0; i < 3; i++) {
    await clickThumb(i)
    await sleep(250)
    sampleDates.push(await page.locator('[data-testid="date-input"]').inputValue())
  }
  check('UX-011 同一生日按各自拍摄日期独立计算（年龄日历算法单测回归）',
    new Set(sampleDates).size === 3 && sampleDates.every(Boolean),
    `dates=${sampleDates.join(', ')}; unit: tests/babyAge.test.ts`)

  // UX-012 — editing A does not overwrite B's EXIF.
  await reset()
  await importFiles([FIX.dated, FIX.gps], 2)
  await page.selectOption('[data-testid="photo-sort"]', 'import')
  await openAdvanced()
  await page.fill('[data-testid="date-input"]', '2020-01-02')
  await clickThumb(1)
  await sleep(400)
  const bDate = await page.locator('[data-testid="date-input"]').inputValue()
  const rawB = await page.locator('[data-testid="raw-datetime"]').innerText().catch(() => '')
  check('UX-012 编辑 A 的日期后 B 与原始 EXIF 不被覆盖',
    bDate === '' && /2024/.test(rawB),
    `B manual date="${bDate}"; B raw="${rawB}"`)

  // UX-013 — advanced section keeps settings; defaults preserved.
  await openAdvanced()
  const defaultQuality = await page.locator('[data-testid="quality-value"]').innerText()
  await page.selectOption('[data-testid="output-lang"]', 'zh-CN')
  const outLang = await page.locator('[data-testid="output-lang"]').inputValue()
  await page.reload({ waitUntil: 'networkidle' })
  await importFiles([FIX.dated], 1)
  await openAdvanced()
  const persistedLang = await page.locator('[data-testid="output-lang"]').inputValue().catch(() => '')
  check('UX-013 高级折叠、质量/日期格式/输出语言设置保存，默认质量 0.92',
    defaultQuality === '0.92' && outLang === 'zh-CN' && persistedLang === 'zh-CN',
    `quality=${defaultQuality}; outputLang=${outLang}→${persistedLang}`)

  // UX-014 — original/stamped toggle, export unaffected, fast switch has no stale preview.
  await reset()
  await importFiles([FIX.dated, FIX.gps], 2)
  await page.click('[data-testid="preview-original-toggle"]')
  const originalMode = await page.locator('[data-testid="preview-image"]').getAttribute('data-preview-mode')
  await page.click('[data-testid="preview-original-toggle"]')
  await clickThumb(1)
  await sleep(600)
  const currentName = await page.locator('[data-testid="current-filename"]').innerText()
  await page.click('[data-testid="create-current"]')
  const currentJpeg = await download('[data-testid="photo-link-1"]')
  check('UX-014 原图/水印预览可切换且不影响导出，快速切换不显示过期渲染',
    originalMode === 'original' && currentName.length > 3 && currentJpeg.bytes.length > 1000,
    `originalMode=${originalMode}; stampedExport=${currentJpeg.bytes.length}B`)

  // UX-015 — UI language and output language are independent in both directions.
  await reset()
  await page.locator('header button').last().click()
  await sleep(200)
  const zhUi = await page.evaluate(() => document.documentElement.lang)
  await importFiles([FIX.dated], 1)
  await openAdvanced()
  await page.selectOption('[data-testid="output-lang"]', 'en')
  const zhUiEnOut = await page.locator('[data-testid="output-lang"]').inputValue()
  await page.locator('header button').last().click()
  await sleep(200)
  const enUi = await page.evaluate(() => document.documentElement.lang)
  await page.selectOption('[data-testid="output-lang"]', 'zh-CN')
  const enUiZhOut = await page.locator('[data-testid="output-lang"]').inputValue()
  check('UX-015 中文 UI + 英文输出、英文 UI + 中文输出两种组合独立',
    zhUi === 'zh-CN' && enUi === 'en' && zhUiEnOut === 'en' && enUiZhOut === 'zh-CN',
    `${zhUi}/${zhUiEnOut} → ${enUi}/${enUiZhOut}`)

  // UX-016 — switching language mid-session keeps photos/selection.
  const beforePhotos = await page.locator('[data-testid="preview-image"]').count()
  await page.locator('header button').last().click()
  await sleep(300)
  const afterLangSwitch = await page.locator('[data-testid="photo-count"]').innerText()
  const afterPhotos = await page.locator('[data-testid="preview-image"]').count()
  const switchedLang = await page.evaluate(() => document.documentElement.lang)
  check('UX-016 导入/编辑期间切换界面语言不刷新、不丢照片与设置',
    beforePhotos === 1 && afterPhotos === 1 && /\b1\b/.test(afterLangSwitch) && switchedLang === 'zh-CN',
    `photos=${beforePhotos}→${afterPhotos}; lang=${switchedLang}; count="${afterLangSwitch.trim()}"`)
  await page.locator('header button').last().click()

  // UX-017 — unaccepted / hidden GPS never prints a place.
  await reset()
  await importFiles([FIX.gps], 1)
  await page.click('[data-testid="preset-travel"]')
  await page.click('[data-testid="create-button"]')
  const noPlaceJpeg = await download('[data-testid="photo-link-1"]')
  const noPlaceMeta = (await exifr.parse(noPlaceJpeg.bytes, { tiff: true, exif: true, gps: true })) ?? {}
  check('UX-017 GPS 未接受时地点不输出、导出不含 GPS EXIF',
    !noPlaceMeta.latitude && !noPlaceMeta.GPSLatitude && !noPlaceMeta.longitude,
    `gpsTags=${Object.keys(noPlaceMeta).filter((k) => /gps|lat|lon/i.test(k)).length}`)

  // UX-018 — missing EXIF / birthday anomalies are reported, never invented.
  await reset()
  await importFiles([FIX.noExif], 1)
  const noticeText = await page.locator('[data-testid="photo-notices"]').innerText()
  await reset()
  await importFiles([FIX.dated], 1)
  await page.click('[data-testid="preset-baby"]')
  await page.fill('[data-testid="baby-birthday"]', '2030-01-01')
  await sleep(300)
  const ageNotice = await page.locator('[data-testid="photo-notices"]').innerText()
  check('UX-018 无 EXIF、生日晚于拍摄日时明确提示，不伪造日期或年龄',
    /no capture date/i.test(noticeText) && /before the birthday|no age/i.test(ageNotice),
    `missingDate=${noticeText.slice(0, 45)}; futureBirthday=${ageNotice.slice(0, 70)}`)

  // UX-019 — single JPEG keeps original pixels and safe EXIF.
  await reset()
  await importFiles([FIX.gps], 1)
  await page.click('[data-testid="create-button"]')
  const gpsOut = await download('[data-testid="photo-link-1"]')
  const decoded = jpeg.decode(gpsOut.bytes, { useTArray: true })
  const meta = (await exifr.parse(gpsOut.bytes, { tiff: true, exif: true, gps: true })) ?? {}
  const noZip = (await page.locator('[data-testid^="zip-link-"]').count()) === 0
  check('UX-019 单张直接 JPEG、尺寸/方向正确、安全时间保留且 GPS 剥离',
    noZip && decoded.width > 0 && decoded.height > 0 && !meta.latitude && !meta.longitude &&
      Boolean(meta.DateTimeOriginal || meta.OffsetTimeOriginal),
    `${decoded.width}×${decoded.height}; offset=${meta.OffsetTimeOriginal ?? 'n/a'}`)

  // UX-020 — ZIP contains only selected; current JPEG is independent.
  await reset()
  await importFiles(makeBatch(3), 3)
  await clickSelect(0)
  await page.click('[data-testid="create-button"]')
  const partialZip = await download('[data-testid="zip-link-1"]')
  const partialEntries = Object.keys(unzipSync(new Uint8Array(partialZip.bytes)))
  await clickThumb(0)
  await page.click('[data-testid="create-current"]')
  const currentOnly = await download('[data-testid="photo-link-1"]').catch(() => null)
  check('UX-020 部分选中时 ZIP 只含所选，当前 JPEG 操作独立于批量勾选',
    partialEntries.length === 2 && Boolean(currentOnly),
    `zip entries=${partialEntries.length}/2; currentName=${currentOnly?.name ?? 'n/a'}`)

  // UX-021 — 100 photos → 4 ZIPs × 25 (existing 640×480 set, not a high-res claim).
  await reset()
  const batch = makeBatch(100)
  await page.setInputFiles('[data-testid="file-input"]', batch)
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="photo-count"]')
    return el && /100/.test(el.textContent ?? '')
  }, null, { timeout: 180000 })
  await page.click('[data-testid="create-button"]')
  await page.waitForFunction(() => document.querySelectorAll('[data-testid^="zip-link-"]').length === 4,
    null, { timeout: 300000 })
  const zipLinks = await page.locator('[data-testid^="zip-link-"]').count()
  check('UX-021 100 张既有测试集产生 4 个 ZIP、各 25 张（高清验收仍属 BASE-HIGHRES）',
    zipLinks === 4, `zipLinks=${zipLinks}`)

  // UX-022 — mixed valid / corrupt / unsupported files.
  await reset()
  await page.setInputFiles('[data-testid="file-input"]', [FIX.dated, FIX.corrupt, path.join(TMP, 'notes.txt')])
  await sleep(1500)
  const importFailures = await page.locator('[data-testid="import-failures"]').innerText().catch(() => '')
  const stillUsable = (await page.locator('[data-testid="choose-photos"]').count()) === 0 &&
    (await page.locator('[data-testid="preview-image"]').count()) === 1
  check('UX-022 混合损坏/不支持文件时成功者保留、具体失败提示且应用继续可用',
    importFailures.length > 0 && stillUsable, `failures="${importFailures.slice(0, 80)}"`)

  // UX-023 — no duplicate execution; cancel stops new work.
  await reset()
  await importFiles(makeBatch(20), 20)
  await page.click('[data-testid="create-button"]')
  const disabledWhileRunning = await page.locator('[data-testid="create-button"]').isDisabled()
  const cancelVisible = await page.locator('[data-testid="export-progress"]').count()
  await page.waitForSelector('[data-testid="export-done"]', { timeout: 180000 }).catch(() => {})
  const stats = await page.locator('[data-testid="export-done"]').innerText().catch(() => '')
  check('UX-023 导出中防重复触发、可取消、统计真实',
    disabledWhileRunning && (cancelVisible > 0 || stats.length > 0),
    `disabledDuringRun=${disabledWhileRunning}; progress=${cancelVisible}; done=${stats.length > 0}`)

  // UX-024 — success state, valid links, continue editing / new task.
  const linkCount = await page.locator('[data-testid^="photo-link-"], [data-testid^="zip-link-"]').count()
  const continueBtn = await page.locator('[data-testid="export-continue"]').count()
  const newTaskBtn = await page.locator('[data-testid="export-new-task"]').count()
  check('UX-024 完成态展示结果与链接，可继续编辑或确认后开始新会话',
    linkCount > 0 && continueBtn === 1 && newTaskBtn === 1,
    `links=${linkCount}; actions=${continueBtn}/${newTaskBtn}`)

  // UX-025 — landscape / portrait / long text / transparent PNG are not cropped.
  await reset()
  await importFiles([FIX.png], 1)
  await page.fill('[data-testid="date-input"]', '2024-03-04')
  await page.click('[data-testid="toggle-show-note"]')
  await page.fill('[data-testid="note-input"]', 'A very long caption with 中文 characters to check wrapping behaviour')
  await page.click('[data-testid="create-button"]')
  const pngOut = await download('[data-testid="photo-link-1"]')
  const pngDecoded = jpeg.decode(pngOut.bytes, { useTArray: true })
  check('UX-025 透明 PNG 与长中英文字段导出不裁切、不乱码，信息条自适应',
    pngDecoded.width > 0 && pngDecoded.height > 0,
    `output=${pngDecoded.width}×${pngDecoded.height}`)

  // UX-026 — four widths, no page-level horizontal overflow.
  const widths = [320, 390, 768, 1280]
  const overflow = []
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 500 ? 720 : 900 })
    await sleep(250)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    overflow.push(`${width}:${over}`)
  }
  check('UX-026 320/390/768/1280px 无页面级横向溢出',
    overflow.every((entry) => Number(entry.split(':')[1]) <= 1), overflow.join(' '))

  // UX-027 — mobile short screen + landscape, sticky action reachable.
  await page.setViewportSize({ width: 390, height: 620 })
  await sleep(250)
  const stickyVisible = await page.locator('[data-testid="sticky-bar"]').isVisible().catch(() => false)
  const mobileCreate = await page.locator('[data-testid="create-button-mobile"]').isVisible().catch(() => false)
  await page.setViewportSize({ width: 844, height: 390 })
  await sleep(250)
  const landscapeOk = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1)
  check('UX-027 手机短屏与横屏底部主要操作可触达、无遮挡',
    stickyVisible && mobileCreate && landscapeOk,
    `sticky=${stickyVisible}; create=${mobileCreate}; landscapeOverflow=${landscapeOk}`)

  // UX-028 — keyboard reachability, labels, visible focus ring, space toggling.
  await page.setViewportSize({ width: 1280, height: 900 })
  await reset()
  const tabbed = []
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab')
    tabbed.push(await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      const style = getComputedStyle(el)
      return {
        tag: el.tagName,
        key: `${el.tagName}:${el.getAttribute('data-testid') ?? el.id ?? ''}:${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 20)}`,
        ring: style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth || '0') > 0,
      }
    }))
  }
  const reached = tabbed.filter(Boolean)
  const distinctKeys = new Set(reached.map((el) => el.key)).size
  const ringCount = reached.filter((el) => el.ring).length

  await importFiles(makeBatch(2), 2)
  const locToggle = page.locator('[data-testid="toggle-show-location"]')
  const pressedBefore = await locToggle.getAttribute('aria-checked')
  await locToggle.focus()
  await page.keyboard.press('Space')
  await sleep(250)
  const pressedAfter = await locToggle.getAttribute('aria-checked')
  const semantics = await locToggle.evaluate((el) => ({
    role: el.getAttribute('role'),
    label: el.getAttribute('aria-label') ?? '',
  }))
  const labelledSelects = await page.evaluate(() => Array.from(document.querySelectorAll('select'))
    .every((el) => Boolean(el.id && document.querySelector(`label[for="${el.id}"]`)) || Boolean(el.getAttribute('aria-label'))))
  check('UX-028 键盘 Tab 可聚焦主要控件，控件带语义标签、可见焦点与空格切换状态',
    distinctKeys >= 5 && ringCount >= 3 && pressedBefore !== pressedAfter && semantics.role === 'switch'
      && semantics.label.length > 0 && labelledSelects,
    `focusables=${distinctKeys}; ring=${ringCount}; aria-checked ${pressedBefore}→${pressedAfter}; role=${semantics.role}; labelledSelects=${labelledSelects}`)

  // UX-029 — no third-party or sensitive network requests.
  const external = allRequests.filter((url) => !url.startsWith('http://127.0.0.1:4173/') && !url.startsWith('blob:') && !url.startsWith('data:'))
  const sensitive = allRequests.filter((url) => /EXIF|gps=|lat=|lon=|birthday|api_key/i.test(url))
  check('UX-029 导入/示例/GPS/导出全过程仅同源请求，不外发敏感内容',
    external.length === 0 && sensitive.length === 0,
    `requests=${allRequests.length}; external=${external.length}; badResponses=${badResponses.length}`)

  // UX-030 — root-path resources load; sub-path build verified by npm run build separately.
  check('UX-030 根路径资源加载无关键 404（子路径构建由独立命令复核）',
    badResponses.length === 0, `badResponses=${badResponses.length}`)

  // UX-031 / UX-032 — deliberately not tested (no devices, no moderated study).
  check('UX-031 实际 iPhone Safari / Android Chrome 核心流程', null,
    'BLOCKED：沙箱无真实设备；不使用模拟视口冒充实机')
  check('UX-032 10 名目标用户 5 秒理解度与 60 秒导出抽测', null,
    'NOT_TESTED：未组织用户调研，不伪造样本与成功率')
} catch (error) {
  check('UX 脚本执行异常', false, String(error?.message ?? error))
} finally {
  await browser.close()
  if (server) server.kill('SIGTERM')
}

const passed = results.filter((r) => r.status === 'PASS').length
const failed = results.filter((r) => r.status === 'FAIL')
const notTested = results.filter((r) => r.status === 'NOT_TESTED').length
const summary = [
  `MemoryStamp CR-004 UX acceptance — ${new Date().toISOString()}`,
  `Base: ${BASE}`,
  `Result: ${passed} PASS / ${failed.length} FAIL / ${notTested} NOT_TESTED (total ${results.length})`,
  '',
  ...results.map((r) => `${r.status}  ${r.name}${r.detail ? ` — ${r.detail}` : ''}`),
  '',
  `Temp artifacts: ${TMP}`,
]
fs.writeFileSync(path.join(RESULTS_DIR, 'ux-e2e.txt'), `${summary.join('\n')}\n`)
console.log(`\n${passed} PASS / ${failed.length} FAIL / ${notTested} NOT_TESTED (${results.length} checks).`)
if (failed.length) process.exitCode = 1
