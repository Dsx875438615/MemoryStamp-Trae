import { describe, expect, it } from 'vitest'
import { wrapText, shrinkFontIfNeeded, type LayoutOptions } from '@/features/render/layout'

const measure: LayoutOptions['measureText'] = (text, _font, fontSize) =>
  Array.from(text).reduce((acc, ch) => acc + (/[一-鿿]/.test(ch) ? fontSize : fontSize * 0.55), 0)

describe('wrapText', () => {
  it('wraps by words and never exceeds the max width', () => {
    const lines = wrapText(
      'A very long location label somewhere near the sea',
      200,
      '500 20px sans-serif',
      20,
      measure,
    )
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) {
      expect(measure(line, '500 20px sans-serif', 20)).toBeLessThanOrEqual(200)
    }
  })

  it('hard-breaks a single unbroken word that is too wide', () => {
    const lines = wrapText('A'.repeat(80), 120, '400 20px sans-serif', 20, measure)
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) {
      expect(measure(line, '400 20px sans-serif', 20)).toBeLessThanOrEqual(120)
    }
  })

  it('returns nothing for blank text', () => {
    expect(wrapText('   ', 200, '400 20px sans-serif', 20, measure)).toEqual([])
  })

  it('handles CJK text by character breaking', () => {
    const lines = wrapText('这是一段较长的中文纪念文字', 60, '400 18px sans-serif', 18, measure)
    expect(lines.length).toBeGreaterThanOrEqual(1)
    for (const line of lines) {
      expect(measure(line, '400 18px sans-serif', 18)).toBeLessThanOrEqual(60)
    }
  })
})

describe('shrinkFontIfNeeded', () => {
  it('keeps default size when text fits', () => {
    expect(shrinkFontIfNeeded('short', 200, 20, '400 20px sans-serif', measure)).toBe(20)
  })

  it('reduces font to ~83% when single line overflows', () => {
    const result = shrinkFontIfNeeded('A'.repeat(80), 50, 24, '400 24px sans-serif', measure)
    expect(result).toBeLessThan(24)
    expect(result).toBeGreaterThanOrEqual(10)
  })
})
