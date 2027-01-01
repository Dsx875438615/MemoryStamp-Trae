/**
 * 通用文本测量、换行与布局原语。不关心具体模板。
 */

export type StampFieldId = 'date' | 'time' | 'age' | 'location' | 'nickname' | 'note' | 'coordinates'

export type TextRole = 'primary' | 'secondary'

export interface StampTextGroup {
  text: string
  role: TextRole
  /** 语义字段：让模板能按字段取内容，不再靠 role 猜含义（CR-005 修复 D4）。 */
  field?: StampFieldId
  /** 原始本地日历日期 YYYY-MM-DD；仅供需要不受输出语言影响的模板使用。 */
  calendarDate?: string
}

export interface PlacedTextLine {
  text: string
  role: TextRole
  fontSize: number
  font: string
  x: number
  rotation?: number
  baseline: number
  width: number
  align: 'left' | 'center' | 'right'
}

export interface LayoutOptions {
  measureText: (text: string, font: string, fontSize: number) => number
  minPrimaryFontSize?: number
  maxPrimaryFontSize?: number
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * 词优先换行；单个长 word（CJK、URL、无空格串）按字符断。
 */
export function wrapText(
  text: string,
  maxWidth: number,
  font: string,
  fontSize: number,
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

  const segments = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : undefined
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (measureText(candidate, font, fontSize) <= maxWidth) {
      current = candidate
      continue
    }

    if (current) pushCurrent()

    let chunk = ''
    const glyphs = segments ? Array.from(segments.segment(word), part => part.segment) : Array.from(word)
    for (const char of glyphs) {
      const candidateChunk = chunk + char
      if (measureText(candidateChunk, font, fontSize) > maxWidth && chunk) {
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

/**
 * 当长文字可能溢出时，先尝试把字号缩到默认的 83%，再换行。
 */
export function shrinkFontIfNeeded(
  text: string,
  maxWidth: number,
  defaultFontSize: number,
  font: string,
  measureText: LayoutOptions['measureText'],
  ratio = 0.83,
): number {
  const defaultWidth = measureText(text, font, defaultFontSize)
  if (defaultWidth <= maxWidth) return defaultFontSize
  const shrunk = Math.min(defaultFontSize, Math.max(defaultFontSize * ratio, 10))
  // 再看 83% 单行能否放下；能则直接返回，不能再换行处理
  if (measureText(text, font, shrunk) <= maxWidth) return shrunk
  return shrunk
}
