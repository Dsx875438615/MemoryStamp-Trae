/**
 * CR-005 统一布局与渲染
 *
 * 七类外框模板 + Retro 叠印，统一 Canvas 管线：
 *   1. 方向校正后的主体 bitmap 绘制到画布
 *   2. 外框模板在画布外扩部分绘制背景和文字；外框内主体像素保持不变
 *   3. Retro 模板在原图右下角叠印日期点阵，W×H 保持不变
 */

import { getOrientationTransform } from './orientation'
import { wrapText, shrinkFontIfNeeded, type PlacedTextLine, type StampTextGroup } from './layout'
import { isValidDateInput } from '@/utils/exifDate'
import {
  TEMPLATES,
  templateRuns,
  runFont,
  type TemplateRun,
  pickTextColors,
  retroStrokeColor,
  type TemplateId,
  type TemplateSpec,
  type FontRole,
} from './templates'

export interface RenderStampInput {
  bitmap: ImageBitmap
  orientation: number
  groups: StampTextGroup[]
  template: TemplateId
  /** 当前模板实际使用的颜色（默认或用户覆盖）。 */
  color: string
  /** 1 for export; a fraction for previews. */
  scale?: number
  /** When set, scale is derived so the output width does not exceed this. */
  maxWidth?: number
}

export interface RenderedStamp {
  canvas: HTMLCanvasElement
  scale: number
  outputWidth: number
  outputHeight: number
  /** True 表示没有任何有效可绘字段（Retro 另有规则）。 */
  contentEmpty: boolean
}

const MAX_CANVAS_DIMENSION = 16384

export function computePreviewScale(outputWidth: number, maxWidth = 1400): number {
  if (!Number.isFinite(outputWidth) || outputWidth <= 0) return 1
  return Math.min(1, maxWidth / outputWidth)
}

function roleFontSize(spec: TemplateSpec, role: FontRole | 'primary' | 'secondary', S: number): number {
  const table = spec.fontSizesS as Record<string, number>
  const pct = table[role as string] ?? table.primary ?? 0.04
  return Math.max(1, Math.round(S * pct))
}

/** Use the same valid CSS shorthand for measuring and painting. */
export function canvasFont(font: string, fontSize: number): string {
  return font.replace(/^(normal|italic) (\d+) /, `$1 $2 ${fontSize}px `)
}

type Measure = ((text: string, font: string, size: number) => number) & {
  metrics?: (text: string, font: string, size: number) => TextMetrics
}

export function layoutOuterFrame(spec: TemplateSpec, W: number, H: number, groups: StampTextGroup[], measure: Measure) {
  const items = templateRuns(spec.id, groups)
  const S = Math.min(W, H)
  const px = (ratio: number) => Math.round(S * ratio)
  const L = items.length ? px(spec.sidePaddingS ?? 0) : 0
  const T = items.length || spec.id === 'cinema' ? px(spec.topPaddingS ?? 0) : 0
  const canvasW = W + 2 * L
  const barTop = H + T
  const photoRect = { x: L, y: T, w: W, h: H }
  const padding = Math.max(L, px(spec.textPaddingXS ?? 0.03))
  const body = Math.max(1, canvasW - padding * 2)
  const textLines: PlacedTextLine[] = []
  const decorations: { x: number; y: number; w: number; h: number }[] = []
  let cursor = 0

  // Layout uses the ink box, not a line-height estimate. Keep width-only
  // measurers usable for deterministic, non-browser tests.
  function shape(run: TemplateRun, size = roleFontSize(spec, run.primary ? 'primary' : 'secondary', S)) {
    const font = runFont(run)
    const metrics = measure.metrics?.(run.text, font, size)
    const width = metrics?.width ?? measure(run.text, font, size)
    const ascent = metrics?.actualBoundingBoxAscent ?? size * 0.8
    const descent = metrics?.actualBoundingBoxDescent ?? size * 0.2
    return { run, font, size, width, ascent, descent }
  }
  type Shape = ReturnType<typeof shape>
  function place(g: Shape, x: number, baseline: number, align: PlacedTextLine['align'], rotation = 0) {
    textLines.push({ text: g.run.text, role: g.run.primary ? 'primary' : 'secondary',
      font: g.font, fontSize: g.size, width: g.width, x, baseline, align, rotation })
  }

  function block(run: TemplateRun, align: PlacedTextLine['align'] = 'center', x = padding, width = body, tilt = false) {
    const font = runFont(run)
    const base = roleFontSize(spec, run.primary ? 'primary' : 'secondary', S)
    const size = Math.min(base, Math.round(shrinkFontIfNeeded(run.text, width, base, font, measure)))
    const parts = wrapText(run.text, width, font, size, measure)
    for (const [j, text] of parts.entries()) {
      const g = shape({ ...run, text }, size)
      if (cursor) cursor += j ? size * 0.38 : S * (spec.id === 'diary' ? 0.024 : 0.019)
      const offset = align === 'center' ? (width - g.width) / 2 : align === 'right' ? width - g.width : 0
      const angle = tilt && parts.length === 1 && run.style === 'italic' ? -0.018 : 0
      const overhang = Math.abs(Math.sin(angle)) * g.width / 2
      place(g, x + offset, cursor + g.ascent + overhang, align, angle)
      cursor += g.ascent + g.descent + 2 * overhang
    }
  }

  // A short caption may share a row. Numeric age fragments share one baseline.
  function row(runs: TemplateRun[], gap: number, age: boolean) {
    const glyphs = runs.map(run => shape(run))
    const latinAge = age && runs.some(run => /\p{Script=Latin}/u.test(run.text))
    const gaps = runs.map((run, i) => {
      if (!i) return 0
      if (!latinAge) return gap
      return S * (run.primary && !runs[i - 1].primary ? 0.025 : 0.0125)
    })
    const width = glyphs.reduce((sum, g, i) => sum + g.width + gaps[i], 0)
    if (width > body) return false
    const ascent = Math.max(...glyphs.map(g => g.ascent))
    const height = ascent + Math.max(...glyphs.map(g => g.descent))
    let x = (canvasW - width) / 2
    for (const [i, g] of glyphs.entries()) {
      x += gaps[i]
      place(g, x, age ? ascent : (height + g.ascent - g.descent) / 2, 'left')
      x += g.width
    }
    cursor = height
    return true
  }

  const [first, second] = items
  if (spec.splitColumns) {
    const left = items.filter(item => item.runs[0].primary)
    const right = items.filter(item => !item.runs[0].primary)
    if (!left.length || !right.length) {
      for (const item of items) block(item.runs[0], 'left')
    } else {
      const gap = px(0.032)
      const needed = Math.max(...left.map(item => shape(item.runs[0]).width))
      const split = Math.min(body * 0.5, Math.max(needed + gap, body * 0.39))
      for (const item of left) block(item.runs[0], 'left', padding, split - gap)
      const leftHeight = cursor
      const leftCount = textLines.length
      cursor = 0
      for (const item of right) block(item.runs[0], 'right', padding + split + gap, body - split - gap)
      const rightHeight = cursor
      cursor = Math.max(leftHeight, rightHeight)
      textLines.forEach((line, index) => {
        line.baseline += (cursor - (index < leftCount ? leftHeight : rightHeight)) / 2
      })
      const h = Math.min(S * 0.074, Math.max(S * 0.042, cursor * 0.88))
      decorations.push({ x: padding + split, y: (cursor - h) / 2, w: Math.max(1, px(0.0025)), h })
    }
  } else if (first) {
    let consumed = 1
    const align = spec.id === 'diary' ? 'left' : 'center'
    if (spec.id === 'cinema' && second && row([
      first.runs[0], { ...second.runs[0], text: '·' }, second.runs[0],
    ], S * 0.024, false)) {
      consumed = 2
    } else if (spec.id === 'milestone' && first.group.field === 'age') {
      if (!row(first.runs, S * 0.009, true)) {
        block({ text: first.group.text, primary: false, family: 'Lato', style: 'normal', weight: 400 })
      }
      cursor += S * 0.009
    } else {
      block(first.runs[0], align, padding, body, spec.id === 'instant' && first.group.field === 'note')
      if (spec.id === 'gallery' && second) {
        const w = px(0.092), h = Math.max(1, px(0.0016))
        cursor += S * 0.021
        decorations.push({ x: (canvasW - w) / 2, y: cursor, w, h })
        cursor += h
      }
    }
    for (const item of items.slice(consumed)) block(item.runs[0], align)
    if (spec.id === 'diary') decorations.push({ x: px(0.04), y: 0, w: Math.max(1, px(0.0024)), h: cursor })
  }

  const barHeight = items.length
    ? Math.max(px(spec.barMinHeightS ?? 0), Math.ceil(cursor + 2 * S * (spec.paddingYS ?? 0.02)))
    : 0
  const y = barTop + (barHeight - cursor) / 2
  for (const line of textLines) line.baseline += y
  for (const rect of decorations) rect.y += y
  return { photoRect, canvasW, canvasH: barTop + barHeight, barTop, barHeight,
    textLines, contentEmpty: !items.length, decorations }
}


/**
 * Retro 日期点阵：右下角 5×7 点阵样式的数字日期。
 * layout 返回原图 W×H，contentEmpty 时只在有效日期 + showDate=true 才画。
 */
export function layoutRetro(
  W: number,
  H: number,
  groups: StampTextGroup[],
): {
  canvasW: number
  canvasH: number
  hasDate: boolean
  dateText: string
  contentEmpty: boolean
} {
  // filterGroupsForTemplate 保证这里只有 field='date' 的 group。
  // 使用结构化的本地日历日期，不解析带有语言/格式设置的显示字符串，也不做时区转换。
  const dateGroup = groups.find((g) => g.field === 'date')
  const calendarDate = dateGroup?.calendarDate
  const dateMatch = calendarDate?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const dateText = dateMatch && isValidDateInput(calendarDate)
    ? `${dateMatch[1]}.${dateMatch[2]}.${dateMatch[3]}`
    : ''
  const hasDate = Boolean(dateText)
  return {
    canvasW: W,
    canvasH: H,
    hasDate,
    dateText,
    contentEmpty: !hasDate,
  }
}

/** 5×7 点阵数字定义（1 = 点亮）。 */
const RETRO_GLYPHS: Record<string, number[]> = {
  '0': [0b11100, 0b10010, 0b10010, 0b10010, 0b10010, 0b10010, 0b11100],
  '1': [0b01000, 0b11000, 0b01000, 0b01000, 0b01000, 0b01000, 0b11100],
  '2': [0b11100, 0b00010, 0b00010, 0b01100, 0b10000, 0b10000, 0b11110],
  '3': [0b11100, 0b00010, 0b00010, 0b01100, 0b00010, 0b00010, 0b11100],
  '4': [0b00110, 0b01010, 0b10010, 0b10010, 0b11110, 0b00010, 0b00010],
  '5': [0b11110, 0b10000, 0b11100, 0b00010, 0b00010, 0b10010, 0b01100],
  '6': [0b01100, 0b10000, 0b10000, 0b11100, 0b10010, 0b10010, 0b01100],
  '7': [0b11110, 0b00010, 0b00100, 0b01000, 0b10000, 0b10000, 0b10000],
  '8': [0b01100, 0b10010, 0b10010, 0b01100, 0b10010, 0b10010, 0b01100],
  '9': [0b01100, 0b10010, 0b10010, 0b01110, 0b00010, 0b00010, 0b11100],
  '/': [0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  '-': [0b00000, 0b00000, 0b00000, 0b11110, 0b00000, 0b00000, 0b00000],
  '.': [0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b01000],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  ':': [0b00000, 0b01000, 0b00000, 0b00000, 0b00000, 0b01000, 0b00000],
  '(': [0b00010, 0b00100, 0b01000, 0b01000, 0b01000, 0b00100, 0b00010],
  ')': [0b01000, 0b00100, 0b00010, 0b00010, 0b00010, 0b00100, 0b01000],
  '年': [0b11111, 0b00000, 0b10101, 0b00000, 0b01010, 0b11111, 0b01010],
  '月': [0b11111, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0b11111],
  '日': [0b11111, 0b10001, 0b10001, 0b10101, 0b10001, 0b10001, 0b11111],
}

export function renderStampedPhoto(input: RenderStampInput): RenderedStamp {
  const { bitmap } = input
  const srcWidth = bitmap.width
  const srcHeight = bitmap.height
  const transform = getOrientationTransform(input.orientation, srcWidth, srcHeight)
  const spec = TEMPLATES[input.template]
  const textColors = pickTextColors(input.color)

  const W = transform.outputWidth
  const H = transform.outputHeight

  const measureCanvas = document.createElement('canvas')
  const measureCtx = measureCanvas.getContext('2d')
  if (!measureCtx) throw new Error('Canvas 2D unsupported.')
  const measure: ReturnType<typeof createMeasure> = createMeasure(measureCtx)

  if (spec.kind === 'retro-overlay') {
    const result = layoutRetro(W, H, input.groups)
    const scale = input.scale ?? (input.maxWidth ? computePreviewScale(W, input.maxWidth) : 1)
    const outputWidth = Math.max(1, Math.round(W * scale))
    const outputHeight = Math.max(1, Math.round(H * scale))
    if (outputWidth > MAX_CANVAS_DIMENSION || outputHeight > MAX_CANVAS_DIMENSION) {
      throw new Error('Canvas size beyond browser safe limit.')
    }
    const canvas = document.createElement('canvas')
    canvas.width = outputWidth
    canvas.height = outputHeight
    const ctx = canvas.getContext('2d')!
    // PNG 透明 → 白底
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, outputWidth, outputHeight)
    const [a, b, c, d, e, f] = transform.matrix
    ctx.save()
    ctx.setTransform(a * scale, b * scale, c * scale, d * scale, e * scale, f * scale)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, srcWidth, srcHeight)
    ctx.restore()
    // Retro 日期点阵
    if (result.hasDate) {
      ctx.save()
      ctx.scale(scale, scale)
      drawRetroDate(ctx, result.dateText, W, H, input.color)
      ctx.restore()
    }
    return {
      canvas,
      scale,
      outputWidth,
      outputHeight,
      contentEmpty: !result.hasDate,
    }
  }

  // 外框模板
  const layout = layoutOuterFrame(spec, W, H, input.groups, measure)
  const scale = input.scale ?? (input.maxWidth ? computePreviewScale(layout.canvasW, input.maxWidth) : 1)
  const outputWidth = Math.max(1, Math.round(layout.canvasW * scale))
  const outputHeight = Math.max(1, Math.round(layout.canvasH * scale))
  if (outputWidth > MAX_CANVAS_DIMENSION || outputHeight > MAX_CANVAS_DIMENSION) {
    throw new Error('Canvas size beyond browser safe limit.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = outputHeight
  const ctx = canvas.getContext('2d')!

  ctx.scale(scale, scale)
  // 整画布先填模板颜色（Cinema 黑色；其他白/米），这样外框区和底栏都是这个颜色
  ctx.fillStyle = input.color
  ctx.fillRect(0, 0, layout.canvasW, layout.canvasH)

  // 绘制方向校正后的主体（PNG 透明 → 白底在主体区先铺）
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(layout.photoRect.x, layout.photoRect.y, layout.photoRect.w, layout.photoRect.h)

  const [a, b, c, d, e, f] = transform.matrix
  ctx.save()
  ctx.setTransform(a * scale, b * scale, c * scale, d * scale, (e + layout.photoRect.x) * scale, (f + layout.photoRect.y) * scale)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, srcWidth, srcHeight)
  ctx.restore()

  // 细分隔线 / 装饰元素（Signature、Diary 有竖线，Cinema 有上下边框已由扩展体现）
  if (!layout.contentEmpty) {
    ctx.fillStyle = textColors.secondary
    ctx.globalAlpha = spec.id === 'signature' ? 0.72 : spec.id === 'diary' ? 0.67 : 0.48
    for (const rect of layout.decorations) ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
    ctx.globalAlpha = 1
  }

  // 绘制外框模板文字
  if (!layout.contentEmpty) {
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    for (const line of layout.textLines) {
      ctx.font = canvasFont(line.font, line.fontSize)
      ctx.fillStyle = line.role === 'primary' ? textColors.primary : textColors.secondary
      if (line.rotation) {
        ctx.save()
        ctx.translate(line.x + line.width / 2, line.baseline)
        ctx.rotate(line.rotation)
        ctx.fillText(line.text, -line.width / 2, 0)
        ctx.restore()
      } else {
        ctx.fillText(line.text, line.x, line.baseline)
      }
    }
  }

  return {
    canvas,
    scale,
    outputWidth,
    outputHeight,
    contentEmpty: layout.contentEmpty,
  }
}

export function createMeasure(ctx: CanvasRenderingContext2D): Measure {
  const metrics = (text: string, font: string, fontSize: number) => {
    ctx.font = canvasFont(font, fontSize)
    return ctx.measureText(text)
  }
  return Object.assign((text: string, font: string, size: number) => metrics(text, font, size).width, { metrics })
}

function drawRetroDate(
  ctx: CanvasRenderingContext2D,
  dateText: string,
  W: number,
  H: number,
  color: string,
) {
  const S = Math.min(W, H)
  const step = S * 0.0074
  const pad = S * 0.036
  const advance = (ch: string) => (ch === '.' ? 3 : 6) * step
  const totalWidth = Array.from(dateText).reduce((sum, ch) => sum + advance(ch), 0) - step
  const top = H - pad - 7 * step
  // Paint the whole outline before filling, so a dot never cuts into its neighbour.
  for (const outline of [true, false]) {
    let x = W - pad - totalWidth
    const border = outline ? step * 0.2 : 0
    ctx.fillStyle = outline ? retroStrokeColor(color) : color
    for (const ch of dateText) {
      const glyph = RETRO_GLYPHS[ch]
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (glyph[row] & (1 << (4 - col))) {
            const left = x + (col - (ch === '.' ? 1 : 0)) * step
            ctx.fillRect(left - border, top + row * step - border, step + 2 * border, step + 2 * border)
          }
        }
      }
      x += advance(ch)
    }
  }
}
