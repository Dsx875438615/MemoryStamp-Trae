/**
 * Watermark layout math. Pure functions only — the canvas renderer supplies
 * the real text measurement function, tests supply a deterministic fake.
 *
 * Invariants (spec §8.3):
 *  - the photo itself is never cropped or overlapped;
 *  - the bar grows with the number of wrapped lines;
 *  - no text line may extend past the horizontal padding;
 *  - font sizes scale with the image width and stay within readable bounds.
 */

export type TextRole = 'primary' | 'secondary'

export interface StampTextGroup {
  text: string
  role: TextRole
}

export interface PlacedTextLine {
  text: string
  role: TextRole
  fontSize: number
  x: number
  baseline: number
  width: number
}

export interface StampLayout {
  width: number
  photoHeight: number
  barHeight: number
  canvasHeight: number
  paddingX: number
  paddingY: number
  primaryFontSize: number
  secondaryFontSize: number
  maxTextWidth: number
  lines: PlacedTextLine[]
}

export interface LayoutOptions {
  /** Measure a single line with the final font applied. */
  measureText: (text: string, fontSize: number, role: TextRole) => number
  minPrimaryFontSize?: number
  maxPrimaryFontSize?: number
  /** Hard cap on generated lines, to protect memory on pathological input. */
  maxLines?: number
}

const DEFAULT_MIN_PRIMARY = 18
const DEFAULT_MAX_PRIMARY = 72
const DEFAULT_MAX_LINES = 24

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * Word-wrap, with a character-level fallback for single words that are wider
 * than the available width (URLs, long unbroken strings, CJK runs).
 */
export function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  role: TextRole,
  measureText: LayoutOptions['measureText'],
): string[] {
  const clean = normalizeWhitespace(text)
  if (!clean || maxWidth <= 0) return []

  const words = clean.split(' ')
  const out: string[] = []
  let current = ''

  const pushCurrent = () => {
    if (current) {
      out.push(current)
      current = ''
    }
  }

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (measureText(candidate, fontSize, role) <= maxWidth) {
      current = candidate
      continue
    }

    if (current) {
      pushCurrent()
    }

    // The word alone is too wide: hard-break it character by character.
    let chunk = ''
    for (const char of word) {
      const candidateChunk = chunk + char
      if (measureText(candidateChunk, fontSize, role) > maxWidth && chunk) {
        out.push(chunk)
        chunk = char
      } else {
        chunk = candidateChunk
      }
    }
    current = chunk
  }

  pushCurrent()
  return out
}

export function computeStampLayout(
  width: number,
  photoHeight: number,
  groups: StampTextGroup[],
  options: LayoutOptions,
): StampLayout {
  const safeWidth = Math.max(1, Math.round(width))
  const safePhotoHeight = Math.max(0, Math.round(photoHeight))

  const minPrimary = options.minPrimaryFontSize ?? DEFAULT_MIN_PRIMARY
  const maxPrimary = options.maxPrimaryFontSize ?? DEFAULT_MAX_PRIMARY
  const primaryFontSize = Math.round(clamp(safeWidth * 0.03, minPrimary, maxPrimary))
  const secondaryFontSize = Math.round(clamp(primaryFontSize * 0.6, 13, 44))

  const paddingX = Math.round(clamp(safeWidth * 0.035, 20, 96))
  const paddingY = Math.round(clamp(safeWidth * 0.024, 16, 72))
  const maxTextWidth = Math.max(1, safeWidth - paddingX * 2)

  const blocks = groups
    .map((group) => {
      const fontSize = group.role === 'primary' ? primaryFontSize : secondaryFontSize
      const wrapped = wrapText(group.text, maxTextWidth, fontSize, group.role, options.measureText)
      return { role: group.role, fontSize, wrapped }
    })
    .filter((block) => block.wrapped.length > 0)

  if (blocks.length === 0) {
    return {
      width: safeWidth,
      photoHeight: safePhotoHeight,
      barHeight: 0,
      canvasHeight: safePhotoHeight,
      paddingX,
      paddingY,
      primaryFontSize,
      secondaryFontSize,
      maxTextWidth,
      lines: [],
    }
  }

  const maxLines = options.maxLines ?? DEFAULT_MAX_LINES
  const gap = Math.round(secondaryFontSize * 0.5)

  const lines: PlacedTextLine[] = []
  let cursorY = paddingY

  for (let blockIndex = 0; blockIndex < blocks.length; blockIndex++) {
    if (lines.length >= maxLines) break
    const block = blocks[blockIndex]
    if (blockIndex > 0) cursorY += gap
    const lineHeight = Math.round(block.fontSize * 1.35)
    for (const text of block.wrapped) {
      if (lines.length >= maxLines) break
      lines.push({
        text,
        role: block.role,
        fontSize: block.fontSize,
        x: paddingX,
        baseline: cursorY + Math.round(block.fontSize * 0.82),
        width: options.measureText(text, block.fontSize, block.role),
      })
      cursorY += lineHeight
    }
  }

  const barHeight = cursorY + paddingY

  return {
    width: safeWidth,
    photoHeight: safePhotoHeight,
    barHeight,
    canvasHeight: safePhotoHeight + barHeight,
    paddingX,
    paddingY,
    primaryFontSize,
    secondaryFontSize,
    maxTextWidth,
    lines,
  }
}
