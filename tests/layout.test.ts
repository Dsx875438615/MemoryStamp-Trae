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
  const date: StampTextGroup = { text: 'June 15, 2024 · 2:30 PM', role: 'primary', field: 'date', calendarDate: '2024-06-15' }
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
      dateText: '2024.06.15',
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

  it('Retro uses the canonical calendar date and not the localized display text', () => {
    const english = { ...date, text: 'June 15, 2024 · 2:30 PM' }
    const chinese = { ...date, text: '2024年6月15日 · 下午2:30' }
    expect(layoutRetro(1200, 1600, [english]).dateText).toBe('2024.06.15')
    expect(layoutRetro(1200, 1600, [chinese]).dateText).toBe('2024.06.15')
  })

  it('Retro keeps all calendar date components for every month, leap day and year boundary', () => {
    const dates = [
      '2026-01-01', '2026-02-09', '2026-03-10', '2026-04-11',
      '2026-05-12', '2026-06-18', '2026-07-13', '2026-08-14',
      '2026-09-15', '2026-10-16', '2026-11-17', '2026-12-31',
      '2024-02-29', '2025-12-31', '2026-01-01',
    ]
    for (const calendarDate of dates) {
      const actual = layoutRetro(1200, 1600, [{ text: 'localized text', role: 'primary', field: 'date', calendarDate }])
      expect(actual.dateText).toBe(calendarDate.replaceAll('-', '.'))
      expect(actual.hasDate).toBe(true)
    }
  })

  it('Retro does not fabricate a date when the date field is missing or invalid', () => {
    for (const calendarDate of [undefined, '2025-02-29', '']) {
      const actual = layoutRetro(1200, 1600, [{ text: 'June 18, 2026', role: 'primary', field: 'date', calendarDate }])
      expect(actual).toMatchObject({ hasDate: false, dateText: '', contentEmpty: true })
    }
  })
})

describe('A2.1 layout safety', () => {
  const date: StampTextGroup = { text: 'June 15, 2024', role: 'primary', field: 'date' }
  const location: StampTextGroup = { text: 'Kyoto, Japan', role: 'secondary', field: 'location' }
  it('keeps Signature photo flush, with independent text margins and a divider', () => {
    const l = layoutOuterFrame(TEMPLATES.signature, 1200, 1600, [date, location], measure)
    expect(l.photoRect).toEqual({ x: 0, y: 0, w: 1200, h: 1600 })
    expect(l.textLines[0].x).toBe(53)
    expect(l.textLines[1].x + l.textLines[1].width).toBeCloseTo(1147)
    expect(l.decorations).toHaveLength(1)
    expect(l.textLines[0].x + l.textLines[0].width).toBeLessThan(l.decorations[0].x)
    expect(l.textLines[1].x).toBeGreaterThan(l.decorations[0].x + l.decorations[0].w)
  })
  it('simplifies a single Signature column and keeps missing fields out of the bar', () => {
    const l = layoutOuterFrame(TEMPLATES.signature, 1200, 1600, [date], measure)
    expect(l.decorations).toHaveLength(0)
    expect(l.textLines).toHaveLength(1)
    expect(l.textLines[0].x).toBe(53)
    for (const id of ['gallery', 'instant', 'postcard'] as const) {
      const empty = layoutOuterFrame(TEMPLATES[id], 1200, 1600, [], measure)
      expect(empty.photoRect).toEqual({ x: 0, y: 0, w: 1200, h: 1600 })
      expect([empty.canvasW, empty.canvasH]).toEqual([1200, 1600])
    }
  })
  it('gives Instant a handwritten note priority without discarding the date', () => {
    const note: StampTextGroup = { text: 'Little moments', role: 'secondary', field: 'note' }
    const l = layoutOuterFrame(TEMPLATES.instant, 1200, 1600, [date, note], measure)
    expect(l.textLines.map(line => line.text)).toEqual([note.text, date.text])
    expect(l.textLines[0].fontSize).toBeGreaterThan(l.textLines[1].fontSize)
    expect(l.textLines[0].font).toContain('italic')
  })
})

describe('CR-006 template typography', () => {
  const date: StampTextGroup = { field: 'date', role: 'primary', text: 'June 18' }
  const place: StampTextGroup = { field: 'location', role: 'secondary', text: 'Kyoto' }

  it('keeps Day 0 visible and separates numeric fragments from their units', () => {
    const age: StampTextGroup = { field: 'age', role: 'secondary', text: '第0天' }
    const { textLines } = layoutOuterFrame(TEMPLATES.milestone, 1000, 1200, [date, age], measure)
    expect(textLines.map(l => [l.text, l.fontSize])).toEqual([['第', 40], ['0', 92], ['天', 40], ['June 18', 40]])
  })

  it('uses a separator only when Cinema fits the caption on one line', () => {
    const cinema = (text: string) => layoutOuterFrame(TEMPLATES.cinema, 1000, 1200, [date, { ...place, text }], measure)
    expect(cinema(place.text).textLines.map(l => l.text)).toEqual([date.text, '·', place.text])
    const long = cinema('Kyoto'.repeat(20)).textLines
    expect(long.map(l => l.text).join('')).toBe(date.text + 'Kyoto'.repeat(20))
    expect(long[1].baseline).toBeGreaterThan(long[0].baseline)
  })

  it('omits empty-column rules and solitary gallery ornaments', () => {
    for (const spec of [TEMPLATES.signature, TEMPLATES.gallery]) {
      expect(layoutOuterFrame(spec, 800, 1200, [date], measure).decorations).toHaveLength(0)
      expect(layoutOuterFrame(spec, 800, 1200, [date, place], measure).decorations).toHaveLength(1)
    }
  })
})

it('A4 keeps English age segments distinct without spreading Chinese units', () => {
  for (const [text, inner, outer] of [['1 year 3 months', 12.5, 25], ['1岁3个月', 9, 9]] as const) {
    const [n, unit, next] = layoutOuterFrame(TEMPLATES.milestone, 1000, 1400,
      [{ field: 'age', role: 'primary', text }], measure).textLines
    expect(unit.x - n.x - n.width).toBeCloseTo(inner)
    expect(next.x - unit.x - unit.width).toBeCloseTo(outer)
  }
})
