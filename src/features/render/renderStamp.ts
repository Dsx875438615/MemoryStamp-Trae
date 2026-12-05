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

function roleFont(spec: TemplateSpec, role: FontRole | 'primary' | 'secondary', weight = 500): string {
  const table = spec.fontFamilies as Record<string, string>
  const family = table[role as string] ?? table.primary
  const style = role === 'diary-italic' || (spec.id === 'instant' && role === 'primary') ? 'italic' : 'normal'
  // Font descriptor; the actual CSS shorthand is constructed with the measured size.
  return `${style} ${weight} ${family}`
}

/** Use the same valid CSS shorthand for measuring and painting. */
export function canvasFont(font: string, fontSize: number): string {
  return font.replace(/^(normal|italic) (\d+) /, `$1 $2 ${fontSize}px `)
}

/** Signature 双栏时按左右分：primary 字段在左，secondary 在右。 */
function splitSignatureGroups(groups: StampTextGroup[]): { left: StampTextGroup[]; right: StampTextGroup[] } {
  const left: StampTextGroup[] = []
  const right: StampTextGroup[] = []
  for (const g of groups) {
    if (g.role === 'primary') left.push(g)
    else right.push(g)
  }
  return { left, right }
}

function placeLines({
  text,
  maxWidth,
  defaultFontSize,
  font,
  x,
  startY,
  role,
  align = 'left',
  gapRatio = 0.5,
  measure,
}: {
  text: string
  maxWidth: number
  defaultFontSize: number
  font: string
  x: number
  startY: number
  role: 'primary' | 'secondary'
  align?: 'left' | 'center' | 'right'
  gapRatio?: number
  measure: (text: string, font: string, fontSize: number) => number
}): { lines: PlacedTextLine[]; bottomY: number } {
  const fontSize = shrinkFontIfNeeded(text, maxWidth, defaultFontSize, font, measure)
  const wrapped = wrapText(text, maxWidth, font, fontSize, measure)
  const lineHeight = Math.round(fontSize * 1.35)
  const gap = Math.round(defaultFontSize * gapRatio)
  const lines: PlacedTextLine[] = []
  let cursorY = startY
  for (let i = 0; i < wrapped.length; i++) {
    const lineWidth = measure(wrapped[i], font, fontSize)
    const actualX = align === 'center' ? x + Math.round((maxWidth - lineWidth) / 2) : align === 'right' ? x + maxWidth - lineWidth : x
    lines.push({
      text: wrapped[i],
      role,
      fontSize,
      font,
      x: actualX,
      baseline: cursorY + Math.round(fontSize),
      width: lineWidth,
      align,
    })
    cursorY += lineHeight
    if (i < wrapped.length - 1) cursorY += Math.round(defaultFontSize * 0.15)
  }
  const bottomY = cursorY - Math.round(defaultFontSize * 0.15) + gap
  return { lines, bottomY }
}

/**
 * 七类外框模板共用逻辑：根据 spec 里的边距/底栏 S% 参数扩展画布，
 * 然后在扩展区内部署 Signature/Gallery/Diary/Cinema/Milestone/Postcard 的特殊版式。
 */
export function layoutOuterFrame(
  spec: TemplateSpec,
  W: number,
  H: number,
  groups: StampTextGroup[],
  measure: (text: string, font: string, fontSize: number) => number,
): {
  photoRect: { x: number; y: number; w: number; h: number }
  canvasW: number
  canvasH: number
  barTop: number
  barHeight: number
  textLines: PlacedTextLine[]
  contentEmpty: boolean
  decorations: { x: number; y: number; w: number; h: number }[]
} {
  groups = groups.filter((g) => g.text?.trim())
  const S = Math.min(W, H)
  const L = Math.round(S * (spec.sidePaddingS ?? 0))
  const T = Math.round(S * (spec.topPaddingS ?? 0))
  const bottomBarMin = Math.round(S * (spec.barMinHeightS ?? 0))
  const barPaddingY = Math.round(S * (spec.paddingYS ?? 0.02))

  const canvasW = W + L * 2
  const photoRect = { x: L, y: T, w: W, h: H }
  const barTop = T + H

  const hasContent = groups.some((g) => g.text && g.text.trim())
  if (!hasContent) {
    return {
      photoRect: { x: 0, y: spec.id === 'cinema' ? T : 0, w: W, h: H },
      canvasW: W,
      canvasH: H + (spec.id === 'cinema' ? T : 0),
      barTop: H + (spec.id === 'cinema' ? T : 0),
      barHeight: 0,
      textLines: [],
      contentEmpty: true,
      decorations: [],
    }
  }
  const textLines: PlacedTextLine[] = []
  let bottomCursor = barTop + barPaddingY

  const decorations: { x: number; y: number; w: number; h: number }[] = []
  const textX = Math.max(L, Math.round(S * (spec.textPaddingXS ?? 0.03)))
  const bodyW = Math.max(1, canvasW - textX * 2)

  switch (spec.id) {
    case 'signature': {
      // 双栏：primary 左、secondary 右，细分隔线
      const { left, right } = splitSignatureGroups(groups)
      const split = left.length > 0 && right.length > 0
      const columnGap = split ? Math.round(bodyW * 0.04) : 0
      const leftW = split ? Math.floor((bodyW - columnGap) / 2) : bodyW
      const rightW = split ? bodyW - columnGap - leftW : bodyW
      const leftLines: PlacedTextLine[] = []
      const rightLines: PlacedTextLine[] = []
      const addColumn = (items: StampTextGroup[], x: number, width: number, align: 'left' | 'right', out: PlacedTextLine[]) => {
        let cursor = 0
        for (const g of items) {
          const { lines, bottomY } = placeLines({
            text: g.text, maxWidth: width,
            defaultFontSize: roleFontSize(spec, g.role, S),
            font: roleFont(spec, g.role, g.role === 'primary' ? 500 : 400),
            x, startY: cursor, role: g.role, align, measure,
          })
          out.push(...lines)
          cursor = bottomY
        }
        return cursor
      }
      const lh = addColumn(left, textX, leftW, 'left', leftLines)
      const rh = addColumn(right, split ? textX + leftW + columnGap : textX, rightW, split ? 'right' : 'left', rightLines)
      const contentHeight = Math.max(lh, rh)
      const barH = Math.max(bottomBarMin, contentHeight + barPaddingY * 2)
      // Center each column as a block within the common bar, not at unrelated baselines.
      for (const [lines, h] of [[leftLines, lh], [rightLines, rh]] as const) {
        for (const line of lines) textLines.push({ ...line, baseline: barTop + Math.round((barH - h) / 2) + line.baseline })
      }
      if (split) {
        const w = Math.max(1, Math.round(S * 0.001))
        decorations.push({ x: textX + leftW + Math.floor((columnGap - w) / 2), y: barTop + barPaddingY, w, h: Math.max(1, barH - 2 * barPaddingY) })
      }
      bottomCursor = barTop + barH
      break
    }
    case 'gallery': {
      // 居中、衬线
      let cursor = bottomCursor
      for (const [index, g] of groups.entries()) {
        const { lines, bottomY } = placeLines({
          text: g.text,
          maxWidth: bodyW,
          defaultFontSize: roleFontSize(spec, g.role === 'primary' ? 'gallery-serif' : 'secondary', S),
          font: roleFont(spec, g.role === 'primary' ? 'gallery-serif' : 'secondary', g.role === 'primary' ? 500 : 400),
          x: textX,
          startY: cursor - barTop,
          role: g.role,
          align: 'center',
          measure,
        })
        for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
        cursor += bottomY - (cursor - barTop)
        if (g.role === 'primary' && (index === groups.length - 1 || groups[index + 1].role !== 'primary')) {
          const w = Math.max(1, Math.round(S * 0.08))
          const h = Math.max(1, Math.round(S * 0.001))
          decorations.push({ x: Math.round((canvasW - w) / 2), y: cursor, w, h })
          cursor += h + barPaddingY
        }
      }
      bottomCursor = cursor + barPaddingY
      break
    }
    case 'instant': {
      // 手写短句优先
      let cursor = bottomCursor
      const note = groups.find((g) => g.field === 'note')
      const ordered = note ? [note, ...groups.filter((g) => g !== note)] : groups
      for (const g of ordered) {
        const roleKey: FontRole = note ? (g === note ? 'primary' : 'secondary') : g.role
        const fontKey = roleKey
        const { lines, bottomY } = placeLines({
          text: g.text,
          maxWidth: bodyW,
          defaultFontSize: roleFontSize(spec, roleKey, S),
          font: roleFont(spec, fontKey, g.role === 'primary' ? 500 : 400),
          x: textX,
          startY: cursor - barTop,
          role: roleKey,
          align: 'center',
          measure,
        })
        for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
        cursor += bottomY - (cursor - barTop)
      }
      bottomCursor = cursor + barPaddingY
      break
    }
    case 'diary': {
      // 左对齐斜体衬线、细竖线
      let cursor = bottomCursor
      for (const g of groups) {
        const fontKey: FontRole = g.role === 'primary' ? 'diary-italic' : 'secondary'
        const { lines, bottomY } = placeLines({
          text: g.text,
          maxWidth: bodyW,
          defaultFontSize: roleFontSize(spec, g.role === 'primary' ? 'primary' : 'secondary', S),
          font: roleFont(spec, fontKey, 400),
          x: textX,
          startY: cursor - barTop,
          role: g.role,
          measure,
        })
        for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
        cursor += bottomY - (cursor - barTop)
      }
      bottomCursor = cursor + barPaddingY
      break
    }
    case 'cinema': {
      // 居中字幕 + 顶部边框已在 photoRect.y = T 体现
      let cursor = bottomCursor
      for (const g of groups) {
        const fontKey: FontRole = g.role === 'primary' ? 'cinema-primary' : 'cinema-secondary'
        const { lines, bottomY } = placeLines({
          text: g.text,
          maxWidth: bodyW,
          defaultFontSize: roleFontSize(spec, g.role === 'primary' ? 'primary' : 'secondary', S),
          font: roleFont(spec, fontKey, g.role === 'primary' ? 500 : 400),
          x: textX,
          startY: cursor - barTop,
          role: g.role,
          align: 'center',
          measure,
        })
        for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
        cursor += bottomY - (cursor - barTop)
      }
      bottomCursor = cursor + barPaddingY
      break
    }
    case 'milestone': {
      // CR-005 修复 D1：仅当存在 age 字段时才渲染超大年龄数字；
      // 没 age 时不把含时间后缀的 date 文本当作数字正则源，全部字段
      // 回退到普通 placeLines。
      let cursor = bottomCursor
      const ageGroup = groups.find((g) => g.field === 'age')
      if (ageGroup) {
        const ageText = ageGroup.text
        const unitMatch = /^(\d+(?:\.\d+)?)\s*(.+)$/.exec(ageText)
        const unitPart = unitMatch?.[2] ?? ''
        const numPart = unitMatch?.[1] ?? ageText

        const numFontSize = roleFontSize(spec, 'milestone-number', S)
        const unitFontSize = roleFontSize(spec, 'milestone-unit', S)
        const numFont = roleFont(spec, 'milestone-number', 600)
        const unitFont = roleFont(spec, 'milestone-unit', 400)

        const gap = unitPart ? Math.round(S * 0.01) : 0
        const numWidth = measure(numPart, numFont, numFontSize)
        const unitWidth = measure(unitPart, unitFont, unitFontSize)
        const totalWidth = numWidth + gap + unitWidth
        if (totalWidth <= bodyW) {
          const lineX = textX + Math.round((bodyW - totalWidth) / 2)
          const baseline = cursor + numFontSize
          textLines.push({ text: numPart, role: 'primary', fontSize: numFontSize, font: numFont,
            x: lineX, baseline, width: numWidth, align: 'left' })
          if (unitPart) textLines.push({ text: unitPart, role: 'secondary', fontSize: unitFontSize, font: unitFont,
            x: lineX + numWidth + gap, baseline, width: unitWidth, align: 'left' })
          cursor += Math.round(numFontSize * 1.4) + Math.round(S * 0.015)
        } else {
          for (const [text, font, size, role] of [[numPart, numFont, numFontSize, 'primary'], [unitPart, unitFont, unitFontSize, 'secondary']] as const) {
            if (!text) continue
            const placed = placeLines({ text, font, defaultFontSize: size, role, x: textX, maxWidth: bodyW,
              startY: cursor - barTop, align: 'center', measure })
            for (const line of placed.lines) textLines.push({ ...line, baseline: barTop + line.baseline })
            cursor = barTop + placed.bottomY
          }
        }

        for (const g of groups.filter((g) => g !== ageGroup)) {
          const { lines, bottomY } = placeLines({
            text: g.text,
            maxWidth: bodyW,
            defaultFontSize: roleFontSize(spec, 'milestone-secondary', S),
            font: roleFont(spec, 'milestone-secondary', 400),
            x: textX,
            startY: cursor - barTop,
            role: g.role,
            align: 'center',
            measure,
          })
          for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
          cursor += bottomY - (cursor - barTop)
        }
      } else {
        // 没年龄：不尝试大数字，全部字段普通渲染
        for (const g of groups) {
          const { lines, bottomY } = placeLines({
            text: g.text,
            maxWidth: bodyW,
            defaultFontSize: roleFontSize(spec, 'milestone-secondary', S),
            font: roleFont(spec, 'milestone-secondary', g.role === 'primary' ? 600 : 400),
            x: textX,
            startY: cursor - barTop,
            role: g.role,
            align: 'center',
            measure,
          })
          for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
          cursor += bottomY - (cursor - barTop)
        }
      }
      bottomCursor = cursor + barPaddingY
      break
    }
    case 'postcard': {
      // CR-005 修复 D2：有 location 时 location 当大标题；
      // 没 location 时**不把含时间后缀的 date 文本硬当大标题**，全部字段普通渲染。
      let cursor = bottomCursor
      const locationGroup = groups.find((g) => g.field === 'location')
      if (locationGroup) {
        const smallGroups = groups.filter((g) => g !== locationGroup)
        const { lines, bottomY } = placeLines({
          text: locationGroup.text,
          maxWidth: bodyW,
          defaultFontSize: roleFontSize(spec, 'postcard-title', S),
          font: roleFont(spec, 'postcard-title', 600),
          x: textX,
          startY: cursor - barTop,
          role: 'primary',
          align: 'center',
          measure,
        })
        for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
        cursor += bottomY - (cursor - barTop)
        for (const g of smallGroups) {
          const { lines, bottomY } = placeLines({
            text: g.text,
            maxWidth: bodyW,
            defaultFontSize: roleFontSize(spec, 'postcard-secondary', S),
            font: roleFont(spec, 'postcard-secondary', 400),
            x: textX,
            startY: cursor - barTop,
            role: 'secondary',
            align: 'center',
            measure,
          })
          for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
          cursor += bottomY - (cursor - barTop)
        }
      } else {
        for (const g of groups) {
          const { lines, bottomY } = placeLines({
            text: g.text,
            maxWidth: bodyW,
            defaultFontSize: roleFontSize(spec, 'postcard-secondary', S),
            font: roleFont(spec, 'postcard-secondary', 400),
            x: textX,
            startY: cursor - barTop,
            role: 'secondary',
            align: 'center',
            measure,
          })
          for (const l of lines) textLines.push({ ...l, baseline: barTop + l.baseline })
          cursor += bottomY - (cursor - barTop)
        }
      }
      bottomCursor = cursor + barPaddingY
      break
    }
  }

  const barHeight = Math.max(bottomBarMin, bottomCursor - barTop)
  const finalCanvasH = T + H + barHeight

  return {
    photoRect,
    canvasW,
    canvasH: finalCanvasH,
    barTop,
    barHeight,
    textLines,
    contentEmpty: false,
    decorations,
  }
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
    for (const rect of layout.decorations) ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
    if (spec.id === 'diary') {
      const S = Math.min(W, H)
      const p = Math.round(S * (spec.textPaddingXS ?? 0.03))
      const padY = Math.round(S * (spec.paddingYS ?? 0.02))
      ctx.fillRect(Math.round(p / 2), layout.barTop + padY, Math.max(1, Math.round(S * 0.0015)), Math.max(1, layout.barHeight - 2 * padY))
    }
  }

  // 绘制外框模板文字
  if (!layout.contentEmpty) {
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    for (const line of layout.textLines) {
      ctx.font = canvasFont(line.font, line.fontSize)
      ctx.fillStyle = line.role === 'primary' ? textColors.primary : textColors.secondary
      ctx.fillText(line.text, line.x, line.baseline)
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

export function createMeasure(ctx: CanvasRenderingContext2D) {
  return (text: string, font: string, fontSize: number) => {
    ctx.font = canvasFont(font, fontSize)
    return ctx.measureText(text).width
  }
}

function drawRetroDate(
  ctx: CanvasRenderingContext2D,
  dateText: string,
  W: number,
  H: number,
  color: string,
) {
  const S = Math.min(W, H)
  const step = Math.max(2, Math.round(S * 0.007))
  const pad = Math.max(6, Math.round(S * 0.012))

  // 过滤仅保留点阵可画字符
  const glyphs: { char: string; width: number }[] = []
  for (const ch of Array.from(dateText)) {
    if (RETRO_GLYPHS[ch] !== undefined) {
      glyphs.push({ char: ch, width: ch === '年' || ch === '月' || ch === '日' ? 5 : 5 })
    } else if (/[0-9]/.test(ch)) {
      glyphs.push({ char: ch, width: 5 })
    }
  }
  if (glyphs.length === 0) return

  const glyphH = 7 * step
  const gap = step
  const totalW = glyphs.reduce((sum, g) => sum + g.width * step, 0) + gap * (glyphs.length - 1)

  const startX = W - pad - totalW
  const startY = H - pad - glyphH

  const stroke = retroStrokeColor(color)

  let x = startX
  for (const { char } of glyphs) {
    const glyph = RETRO_GLYPHS[char]
    if (!glyph) {
      x += 5 * step + gap
      continue
    }
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row] ?? 0
      for (let col = 0; col < 5; col++) {
        if ((bits >> (4 - col)) & 1) {
          const px = x + col * step
          const py = startY + row * step
          // 描边（黑色/白色 1 像素）+ 主色
          ctx.fillStyle = stroke
          ctx.fillRect(px - 1, py - 1, step + 2, step + 2)
          ctx.fillStyle = color
          ctx.fillRect(px, py, step, step)
        }
      }
    }
    x += 5 * step + gap
  }
}
