import { getOrientationTransform } from './orientation'
import { computeStampLayout, type StampTextGroup, type StampLayout } from './layout'
import { TEMPLATES, type TemplateId } from './templates'

export interface RenderStampInput {
  bitmap: ImageBitmap
  orientation: number
  groups: StampTextGroup[]
  template: TemplateId
  /** 1 for export; a fraction for previews. */
  scale?: number
  /** When set, scale is derived so the output width does not exceed this. */
  maxWidth?: number
}

export interface RenderedStamp {
  canvas: HTMLCanvasElement
  layout: StampLayout
  scale: number
  outputWidth: number
  outputHeight: number
}

const MAX_CANVAS_DIMENSION = 16384

export function computePreviewScale(outputWidth: number, maxWidth = 1400): number {
  if (!Number.isFinite(outputWidth) || outputWidth <= 0) return 1
  return Math.min(1, maxWidth / outputWidth)
}

/**
 * Draw the upright photo plus an information bar *below* the photo.
 * Never crops or overlays the photo area.
 */
export function renderStampedPhoto(input: RenderStampInput): RenderedStamp {
  const { bitmap } = input
  const srcWidth = bitmap.width
  const srcHeight = bitmap.height
  const transform = getOrientationTransform(input.orientation, srcWidth, srcHeight)
  const template = TEMPLATES[input.template]

  const scale =
    input.scale ?? (input.maxWidth ? computePreviewScale(transform.outputWidth, input.maxWidth) : 1)

  const width = Math.max(1, Math.round(transform.outputWidth * scale))
  const photoHeight = Math.max(1, Math.round(transform.outputHeight * scale))

  // Measure with the same font stack that will be used for painting.
  const measureCanvas = document.createElement('canvas')
  const measureCtx = measureCanvas.getContext('2d')
  if (!measureCtx) throw new Error('Canvas 2D is not available in this browser.')

  const layout = computeStampLayout(width, photoHeight, input.groups, {
    measureText: (text, fontSize, role) => {
      measureCtx.font = `${role === 'primary' ? 500 : 400} ${fontSize}px ${template.fontFamily}`
      return measureCtx.measureText(text).width
    },
  })

  if (width > MAX_CANVAS_DIMENSION || layout.canvasHeight > MAX_CANVAS_DIMENSION) {
    throw new Error(
      `The resulting canvas would be ${width}×${layout.canvasHeight}px, beyond this browser's safe canvas size. Please use a smaller copy of the photo.`,
    )
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = layout.canvasHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.')

  // PNG transparency is flattened onto white, as documented in the export rules.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const [a, b, c, d, e, f] = transform.matrix
  ctx.save()
  ctx.setTransform(a * scale, b * scale, c * scale, d * scale, e * scale, f * scale)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, srcWidth, srcHeight)
  ctx.restore()

  if (layout.barHeight > 0) {
    ctx.fillStyle = template.background
    ctx.fillRect(0, photoHeight, width, layout.barHeight)

    const dividerHeight = Math.max(1, Math.round(width / 1400))
    ctx.fillStyle = template.divider
    ctx.fillRect(0, photoHeight, width, dividerHeight)

    ctx.textBaseline = 'alphabetic'
    for (const line of layout.lines) {
      ctx.font = `${line.role === 'primary' ? 500 : 400} ${line.fontSize}px ${template.fontFamily}`
      ctx.fillStyle = line.role === 'primary' ? template.primary : template.secondary
      ctx.fillText(line.text, line.x, photoHeight + line.baseline)
    }
  }

  return {
    canvas,
    layout,
    scale,
    outputWidth: width,
    outputHeight: layout.canvasHeight,
  }
}

export function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality = 0.9): string {
  return canvas.toDataURL('image/jpeg', quality)
}
