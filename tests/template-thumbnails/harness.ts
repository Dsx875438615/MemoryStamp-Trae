import { renderStampedPhoto } from '@/features/render/renderStamp'
import { prepareTemplateFonts } from '@/features/render/fontLoader'
import { filterGroupsForTemplate, resolveStampContent, DEFAULT_STAMP_SETTINGS, type StampSettings } from '@/features/stamp/content'
import { TEMPLATES, TEMPLATE_IDS, type TemplateId } from '@/features/render/templates'

type Language = 'en' | 'zh-CN'
type SampleKind = 'thumbnail' | 'highres'

interface SampleRequest {
  template: TemplateId
  language: Language
  kind: SampleKind
}

interface SampleResponse {
  dataUrl: string
  template: TemplateId
  language: Language
  kind: SampleKind
  sourceSize: { width: number; height: number }
  outputSize: { width: number; height: number }
  groups: Array<{ field?: string; role: string; text: string }>
  settings: Pick<StampSettings, 'template' | 'outputLang' | 'showDate' | 'showLocation' | 'showBabyAge' | 'showNickname' | 'showNote'>
  preparedFonts: string[]
}

const API_NAME = 'renderMemoryStampTemplateSample'
declare global {
  interface Window {
    [API_NAME]?: (input: SampleRequest) => Promise<SampleResponse>
    composeMemoryStampThumbnailProof?: (input: { files: Array<{ id: string; language: Language; url: string }>; output: 'overview' | 'highres' }) => Promise<string>
  }
}

const PHOTO_DATE = '2026-06-18'
const SOURCE_BY_LANG = {
  en: { locationLabel: 'Kyoto, Japan', nickname: 'Mia', note: 'Our first summer in Kyoto' },
  'zh-CN': { locationLabel: '日本京都', nickname: '米娅', note: '京都的第一个夏天' },
} as const

function makeSyntheticPhoto(width: number, height: number): Promise<ImageBitmap> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  const gradient = context.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#bdd1c7')
  gradient.addColorStop(0.42, '#6e9c9d')
  gradient.addColorStop(1, '#394c59')
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#f6d69b'
  context.beginPath()
  context.arc(width * 0.76, height * 0.22, Math.min(width, height) * 0.08, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = 'rgba(255,255,255,.22)'
  context.fillRect(width * 0.1, height * 0.66, width * 0.8, height * 0.08)
  context.fillStyle = 'rgba(24,38,43,.22)'
  context.fillRect(width * 0.16, height * 0.7, width * 0.7, height * 0.16)
  return createImageBitmap(canvas)
}

function makeSettings(template: TemplateId, language: Language): StampSettings {
  const sample = SOURCE_BY_LANG[language]
  return {
    ...DEFAULT_STAMP_SETTINGS,
    template,
    outputLang: language,
    showDate: true,
    showTime: false,
    showLocation: ['signature', 'gallery', 'cinema', 'postcard'].includes(template),
    showBabyAge: template === 'milestone',
    showNickname: template === 'diary',
    showNote: template === 'instant',
    showCoordinates: false,
    babyBirthDate: '2025-03-14',
    nickname: sample.nickname,
    customNote: sample.note,
    templateColors: undefined,
  }
}

window[API_NAME] = async ({ template, language, kind }) => {
  const sourceWidth = kind === 'thumbnail' ? 1200 : 3000
  const sourceHeight = kind === 'thumbnail' ? 1600 : 4000
  const bitmap = await makeSyntheticPhoto(sourceWidth, sourceHeight)
  const settings = makeSettings(template, language)
  const resolved = resolveStampContent({
    effectiveDate: PHOTO_DATE,
    dateOrigin: 'manual',
    locationLabel: SOURCE_BY_LANG[language].locationLabel,
  }, settings)
  const groups = filterGroupsForTemplate(resolved.groups, template)
  try {
    const preparedFonts = await prepareTemplateFonts(template, groups)
    const rendered = renderStampedPhoto({
      bitmap,
      orientation: 1,
      groups,
      template,
      color: TEMPLATES[template].defaultColor,
    })
    try {
      const sourceCanvas = rendered.canvas
      let outputCanvas = sourceCanvas
      if (kind === 'thumbnail') {
        const scale = Math.min(320 / sourceCanvas.width, 320 / sourceCanvas.height)
        outputCanvas = document.createElement('canvas')
        outputCanvas.width = Math.max(1, Math.round(sourceCanvas.width * scale))
        outputCanvas.height = Math.max(1, Math.round(sourceCanvas.height * scale))
        outputCanvas.getContext('2d')!.drawImage(sourceCanvas, 0, 0, outputCanvas.width, outputCanvas.height)
      }
      const result = {
        dataUrl: outputCanvas.toDataURL('image/jpeg', kind === 'thumbnail' ? 0.9 : 0.92),
        template,
        language,
        kind,
        sourceSize: { width: sourceCanvas.width, height: sourceCanvas.height },
        outputSize: { width: outputCanvas.width, height: outputCanvas.height },
        groups: groups.map(({ field, role, text }) => ({ field, role, text })),
        settings: {
          template: settings.template,
          outputLang: settings.outputLang,
          showDate: settings.showDate,
          showLocation: settings.showLocation,
          showBabyAge: settings.showBabyAge,
          showNickname: settings.showNickname,
          showNote: settings.showNote,
        },
        preparedFonts: preparedFonts.map((font) => font.family),
      }
      if (outputCanvas !== sourceCanvas) {
        outputCanvas.width = 0
        outputCanvas.height = 0
      }
      sourceCanvas.width = 0
      sourceCanvas.height = 0
      return result
    } finally {
      if (rendered.canvas.width > 0) {
        rendered.canvas.width = 0
        rendered.canvas.height = 0
      }
    }
  } finally {
    bitmap.close()
  }
}

window.composeMemoryStampThumbnailProof = async ({ files, output }) => {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')!
  if (output === 'overview') {
    const cellW = 380, cellH = 390, gap = 20, cols = 4
    canvas.width = 20 + cols * (cellW + gap)
    canvas.height = 30 + 4 * (cellH + gap)
    context.fillStyle = '#f4f1eb'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#202124'
    context.font = '600 24px system-ui'
    context.fillText('MemoryStamp · Real bilingual template thumbnails', 24, 28)
    for (let index = 0; index < files.length; index++) {
      const file = files[index]
      const image = await createImageBitmap(await (await fetch(file.url)).blob())
      const x = 20 + (index % cols) * (cellW + gap)
      const y = 50 + Math.floor(index / cols) * (cellH + gap)
      context.fillStyle = '#ffffff'
      context.fillRect(x, y, cellW, cellH)
      context.fillStyle = '#202124'
      context.font = '600 16px system-ui'
      context.fillText(`${file.id} · ${file.language}`, x + 12, y + 24)
      const scale = Math.min(155 / image.width, 335 / image.height)
      const width = image.width * scale, height = image.height * scale
      context.drawImage(image, x + (cellW - width) / 2, y + 40 + (335 - height) / 2, width, height)
      image.close()
    }
  } else {
    const rowW = 1500, rowH = 620, gap = 24
    canvas.width = rowW
    canvas.height = 40 + 3 * rowH
    context.fillStyle = '#f4f1eb'
    context.fillRect(0, 0, canvas.width, canvas.height)
    for (let index = 0; index < files.length; index++) {
      const file = files[index]
      const image = await createImageBitmap(await (await fetch(file.url)).blob())
      const x = 20 + (index % 2) * (rowW / 2)
      const y = 20 + Math.floor(index / 2) * rowH
      context.fillStyle = '#202124'
      context.font = '600 18px system-ui'
      context.fillText(`${file.id} · ${file.language} · real rendered footer`, x, y + 22)
      const cropH = Math.round(image.height * 0.3)
      const cropY = image.height - cropH
      const targetW = rowW / 2 - gap * 2
      const targetH = rowH - 54
      const scale = Math.min(targetW / image.width, targetH / cropH)
      const width = image.width * scale, height = cropH * scale
      context.drawImage(image, 0, cropY, image.width, cropH, x + (targetW - width) / 2, y + 34 + (targetH - height) / 2, width, height)
      image.close()
    }
  }
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
  canvas.width = 0
  canvas.height = 0
  return dataUrl
}

document.querySelector('#status')!.textContent = `Ready · ${TEMPLATE_IDS.length} production templates`
