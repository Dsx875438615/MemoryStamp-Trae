// Run with node tests/template/a4.mjs. Only synthetic text and bundled examples.
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 4193 } })
let browser
try {
  await server.listen()
  browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + 'tests/template-thumbnails/sample.html')
  const result = await page.evaluate(async () => {
    const T = await import('/src/features/render/templates.ts')
    const R = await import('/src/features/render/renderStamp.ts')
    const { prepareTemplateFonts } = await import('/src/features/render/fontLoader.ts')
    const measure = R.createMeasure(document.createElement('canvas').getContext('2d'))
    const sizes = [[320, 480], [1080, 1080], [1920, 1080], [3024, 4032], [4032, 3024]]
    const totals = { layouts: 0, colors: 0, jpegs: 0 }
    function check(ok, context) {
      if (!ok) throw new Error(context)
    }
    function luminance(hex) {
      const [r, g, b] = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
        .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    function inkBox(line) {
      const m = measure.metrics(line.text, line.font, line.fontSize)
      const angle = line.rotation || 0
      const xs = [], ys = []
      for (const edge of [-m.actualBoundingBoxLeft, m.actualBoundingBoxRight]) {
        const dx = edge - line.width / 2
        for (const dy of [-m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]) {
          xs.push(line.x + line.width / 2 + dx * Math.cos(angle) - dy * Math.sin(angle))
          ys.push(line.baseline + dx * Math.sin(angle) + dy * Math.cos(angle))
        }
      }
      return { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
    }
    function content(groups) {
      return groups.map(g => g.text).join('').replace(/\s/g, '')
    }
    const photos = await Promise.all(['family-coast', 'baby-morning', 'toddler-steps'].map(async name =>
      createImageBitmap(await (await fetch('/examples/' + name + '.jpg')).blob())))
    for (const spec of T.TEMPLATE_LIST) {
      const id = spec.id
      const retro = id === 'retro'
      const palette = retro ? T.RETRO_PALETTE_COLORS : T.PALETTE_COLORS
      for (const color of [...palette, '#767676', '#808080', '#B8B8B8', '#ff4433']) {
        const inks = retro ? [T.retroStrokeColor(color)] : Object.values(T.pickTextColors(color))
        for (const ink of inks) {
          const [lo, hi] = [color, ink].map(luminance).sort((a, b) => a - b)
          check((hi + 0.05) / (lo + 0.05) >= 4.5, [id, color, ink].join(' '))
        }
        totals.colors++
      }
      for (const zh of [false, true]) {
        const date = { field: 'date', role: 'primary', text: zh ? '2026年6月18日' : 'June 18, 2026', calendarDate: '2026-06-18' }
        const age = { field: 'age', role: 'secondary', text: zh ? '1岁3个月12天' : '1 year 3 months 12 days' }
        const location = { field: 'location', role: 'secondary', text: zh ? '西安' : 'Brighton' }
        const note = { field: 'note', role: 'secondary', text: zh ? '第一次，看海！' : 'Our first beach day' }
        const full = [date, age, location, note]
        const long = [date, age, { ...location, text: location.text.repeat(10) }, { ...note, text: note.text.repeat(6) }]
        for (const groups of [[date], [location], [age], [note], long]) {
          await prepareTemplateFonts(id, groups)
          for (const [w, h] of sizes) {
            const label = [id, zh ? 'zh' : 'en', w, groups.map(g => g.field)].join(' ')
            if (retro) {
              const out = R.layoutRetro(w, h, groups)
              check(out.dateText === (groups.includes(date) ? '2026.06.18' : '') &&
                out.canvasW === w && out.canvasH === h, label)
            } else {
              const out = R.layoutOuterFrame(spec, w, h, groups, measure)
              const p = out.photoRect
              check(p.w === w && p.h === h && p.x * 2 + w === out.canvasW && p.y + h === out.barTop, label)
              const head = { instant: note, milestone: age, postcard: location }[id] ?? date
              const expected = groups.slice().sort((a, b) => Number(b.field === head.field) - Number(a.field === head.field))
              check(content(out.textLines.filter(l => l.text !== '·')) === content(expected), 'Content ' + label)
              const boxes = out.decorations.map(d => ({ ...d, right: d.x + d.w, bottom: d.y + d.h }))
              for (const line of out.textLines) {
                const b = inkBox(line)
                check(b.x >= 0 && b.right <= out.canvasW && b.y >= out.barTop && b.bottom <= out.canvasH, 'Clip ' + label)
                for (const a of boxes) {
                  check(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y, 'Overlap ' + label + ' ' + line.text)
                }
                boxes.push(b)
              }
              if (id === 'milestone' && groups.includes(age)) {
                check(out.textLines.filter(l => l.role === 'primary').map(l => l.text).join('/') === '1/3/12', label)
              }
              if (id === 'instant' && groups[0] === note) check(Boolean(out.textLines[0].rotation) === !zh, label)
            }
            totals.layouts++
          }
        }
        await prepareTemplateFonts(id, full)
        for (const bitmap of photos) {
          const { canvas, outputWidth, outputHeight, contentEmpty } = R.renderStampedPhoto({
            bitmap, orientation: 1, groups: full, template: id, color: palette[0],
          })
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94))
          const decoded = await createImageBitmap(blob)
          check(!contentEmpty && blob.type === 'image/jpeg' && decoded.width === outputWidth &&
            decoded.height === outputHeight && outputWidth >= bitmap.width && outputHeight >= bitmap.height, 'JPEG ' + id)
          decoded.close()
          canvas.width = canvas.height = 0
          totals.jpegs++
        }
      }
    }
    photos.forEach(photo => photo.close())
    return totals
  })
  console.log(result)
} finally {
  await browser?.close()
  await server.close()
}
