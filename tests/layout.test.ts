import { describe, expect, it } from 'vitest'
import { wrapText, shrinkFontIfNeeded, type LayoutOptions, type StampTextGroup } from '@/features/render/layout'
import { layoutOuterFrame, layoutRetro } from '@/features/render/renderStamp'
import { TEMPLATES } from '@/features/render/templates'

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

describe('CR-005 semantic template fields (D1-D3)', () => {
  const date: StampTextGroup = { text: 'June 15, 2024 · 2:30 PM', role: 'primary', field: 'date' }
  const age: StampTextGroup = { text: '2 Years', role: 'primary', field: 'age' }
  const location: StampTextGroup = { text: 'Kyoto, Japan', role: 'secondary', field: 'location' }

  it('Milestone gives only age the large number size and uses secondary size without age', () => {
    const large = Math.round(TEMPLATES.milestone.fontSizesS['milestone-number']! * 1200)
    const normal = Math.round(TEMPLATES.milestone.fontSizesS['milestone-secondary']! * 1200)
    const withAge = layoutOuterFrame(TEMPLATES.milestone, 1200, 1600, [date, age], measure)

    expect(withAge.textLines[0]).toEqual(expect.objectContaining({ text: '2', fontSize: large }))
    expect(withAge.textLines.find((line) => line.text === 'Years')?.fontSize).toBe(normal)
    expect(withAge.textLines.find((line) => line.text === date.text)?.fontSize).toBe(normal)

    const withoutAge = layoutOuterFrame(TEMPLATES.milestone, 1200, 1600, [date, location], measure)
    expect(withoutAge.textLines.map((line) => line.fontSize)).toEqual([normal, normal])
  })

  it('Postcard gives only location the title size and uses secondary size without location', () => {
    const title = Math.round(TEMPLATES.postcard.fontSizesS['postcard-title']! * 1200)
    const normal = Math.round(TEMPLATES.postcard.fontSizesS['postcard-secondary']! * 1200)
    const withLocation = layoutOuterFrame(TEMPLATES.postcard, 1200, 1600, [date, location], measure)

    expect(withLocation.textLines[0]).toEqual(expect.objectContaining({ text: location.text, fontSize: title }))
    expect(withLocation.textLines[1]).toEqual(expect.objectContaining({ text: date.text, fontSize: normal }))

    const withoutLocation = layoutOuterFrame(TEMPLATES.postcard, 1200, 1600, [date, age], measure)
    expect(withoutLocation.textLines.map((line) => line.fontSize)).toEqual([normal, normal])
  })

  it('Retro strips the time suffix and treats a time-only field as no printable date', () => {
    expect(layoutRetro(1200, 1600, [date])).toEqual({
      canvasW: 1200,
      canvasH: 1600,
      hasDate: true,
      dateText: 'June 15, 2024',
      contentEmpty: false,
    })
    expect(layoutRetro(1200, 1600, [{ text: '2:30 PM', role: 'primary', field: 'time' }])).toEqual({
      canvasW: 1200,
      canvasH: 1600,
      hasDate: false,
      dateText: '',
      contentEmpty: true,
    })
  })
})
