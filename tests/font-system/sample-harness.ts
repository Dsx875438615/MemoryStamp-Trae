import { renderStampedPhoto } from '../../src/features/render/renderStamp'
import { prepareTemplateFonts, type PreparedFontReport } from '../../src/features/render/fontLoader'
import { filterGroupsForTemplate } from '../../src/features/stamp/content'
import { TEMPLATES, type TemplateId } from '../../src/features/render/templates'
import type { StampTextGroup } from '../../src/features/render/layout'

type Language = 'en' | 'zh-CN'
type Scenario = 'normal' | 'mixed-long' | 'highres'

interface SampleInput {
  template: TemplateId
  language: Language
  scenario: Scenario
  prepareFonts: boolean
  orientation: 'landscape' | 'portrait'
  /** Optional explicit groups (A4.1 boundary cases). When set, scenario is ignored. */
  groups?: StampTextGroup[]
  /** Optional max preview width (exercises the preview scale path). */
  maxWidth?: number
  label?: string
}

interface SampleResult {
  dataUrl: string
  width: number
  height: number
  preparedFonts: PreparedFontReport[]
  resources: Array<{ url: string; transferSize: number; decodedBodySize: number }>
  elapsedMs: number
  threw: string
}

const CANVAS_TEST_API = 'runMemoryStampFontSample'
declare global {
  interface Window {
    [CANVAS_TEST_API]?: (input: SampleInput) => Promise<SampleResult>
  }
}

function makePhoto(width: number, height: number): Promise<ImageBitmap> {
  const photo = document.createElement('canvas')
  photo.width = width
  photo.height = height
  const ctx = photo.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#dce9e5')
  gradient.addColorStop(0.5, '#b4cbd9')
  gradient.addColorStop(1, '#476c71')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#f5d89a'
  ctx.beginPath()
  ctx.arc(width * 0.76, height * 0.24, Math.min(width, height) * 0.09, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.4)'
  ctx.fillRect(width * 0.12, height * 0.8, width * 0.55, height * 0.015)
  return createImageBitmap(photo)
}

function sampleGroups(language: Language, scenario: Scenario): StampTextGroup[] {
  if (scenario === 'mixed-long') {
    return language === 'en'
      ? [
          { text: 'June 18, 2026', calendarDate: '2026-06-18', role: 'primary', field: 'date' },
          { text: 'Mia · 米娅', role: 'primary', field: 'nickname' },
          { text: 'Kyoto, Japan · 日本京都', role: 'secondary', field: 'location' },
          { text: 'Our first long summer journey together — the quiet streets, evening lanterns, and every little moment we want to remember.', role: 'secondary', field: 'note' },
        ]
      : [
          { text: '2026年6月18日', calendarDate: '2026-06-18', role: 'primary', field: 'date' },
          { text: '米娅 · Mia', role: 'primary', field: 'nickname' },
          { text: '日本京都 · Kyoto, Japan', role: 'secondary', field: 'location' },
          { text: '第一次一起度过漫长的夏日旅程，安静的街道、傍晚的灯笼，还有每一个值得珍藏的小瞬间。A little memory from Kyoto.', role: 'secondary', field: 'note' },
        ]
  }
  if (language === 'en') {
    return [
      { text: 'June 18, 2026', calendarDate: '2026-06-18', role: 'primary', field: 'date' },
      { text: 'Kyoto, Japan', role: 'secondary', field: 'location' },
    ]
  }
  return [
    { text: '2026年6月18日', calendarDate: '2026-06-18', role: 'primary', field: 'date' },
    { text: '日本京都', role: 'secondary', field: 'location' },
  ]
}

window[CANVAS_TEST_API] = async (input) => {
  const started = performance.now()
  const width = input.scenario === 'highres' ? 3000 : input.orientation === 'landscape' ? 1600 : 1200
  const height = input.scenario === 'highres' ? 4000 : input.orientation === 'landscape' ? 1200 : 1600
  const bitmap = await makePhoto(width, height)
  const sourceGroups = input.groups ?? sampleGroups(input.language, input.scenario)
  const groups = filterGroupsForTemplate(sourceGroups, input.template)
  let preparedFonts: PreparedFontReport[] = []
  let threw = ''
  try {
    if (input.prepareFonts) {
      try {
        preparedFonts = await prepareTemplateFonts(input.template, groups)
      } catch (error) {
        // Report the prepare failure instead of rethrowing, so the caller can
        // distinguish "prepare blocked render" (FONT-04 class A misuse) from a
        // successful render with system fallback (FONT-04 class B).
        threw = String(error)
        return {
          dataUrl: '',
          width: 0,
          height: 0,
          preparedFonts,
          resources: [],
          elapsedMs: performance.now() - started,
          threw,
        }
      }
    }
    const rendered = renderStampedPhoto({
      bitmap,
      orientation: 1,
      groups,
      template: input.template,
      color: TEMPLATES[input.template].defaultColor,
      ...(input.maxWidth ? { maxWidth: input.maxWidth } : {}),
    })
    try {
      const dataUrl = rendered.canvas.toDataURL('image/jpeg', 0.92)
      const resources = performance.getEntriesByType('resource')
        .filter((entry) => entry.name.endsWith('.woff2'))
        .map((entry) => {
          const resource = entry as PerformanceResourceTiming
          return { url: resource.name, transferSize: resource.transferSize, decodedBodySize: resource.decodedBodySize }
        })
      return {
        dataUrl,
        width: rendered.outputWidth,
        height: rendered.outputHeight,
        preparedFonts,
        resources,
        elapsedMs: performance.now() - started,
        threw,
      }
    } finally {
      rendered.canvas.width = 0
      rendered.canvas.height = 0
    }
  } finally {
    bitmap.close()
  }
}

document.querySelector('#status')!.textContent = 'Ready'
