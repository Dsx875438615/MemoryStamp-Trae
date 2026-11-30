import { describe, expect, it } from 'vitest'
import { computeStampLayout, wrapText, type LayoutOptions } from '@/features/render/layout'

const measure: LayoutOptions['measureText'] = (text, fontSize) => text.length * fontSize * 0.55

describe('wrapText', () => {
  it('wraps by words and never exceeds the max width', () => {
    const lines = wrapText(
      'A very long location label somewhere near the sea',
      200,
      20,
      'secondary',
      measure,
    )
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) expect(measure(line, 20, 'secondary')).toBeLessThanOrEqual(200)
  })

  it('hard-breaks a single unbroken word that is too wide', () => {
    const lines = wrapText('A'.repeat(80), 120, 20, 'primary', measure)
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) expect(measure(line, 20, 'primary')).toBeLessThanOrEqual(120)
  })

  it('returns nothing for blank text', () => {
    expect(wrapText('   ', 200, 20, 'primary', measure)).toEqual([])
  })
})

describe('computeStampLayout', () => {
  it('adds no bar when there is no content', () => {
    const layout = computeStampLayout(2000, 1500, [], { measureText: measure })
    expect(layout.barHeight).toBe(0)
    expect(layout.canvasHeight).toBe(1500)
    expect(layout.lines).toHaveLength(0)
  })

  it('keeps every line inside the text area', () => {
    const layout = computeStampLayout(
      2000,
      1500,
      [
        { text: 'June 15, 2024 · 14:30', role: 'primary' },
        { text: 'Kyoto, Japan', role: 'secondary' },
      ],
      { measureText: measure },
    )
    expect(layout.lines).toHaveLength(2)
    for (const line of layout.lines) {
      expect(line.width).toBeLessThanOrEqual(layout.maxTextWidth)
      expect(line.x).toBe(layout.paddingX)
    }
  })

  it('grows the bar as lines increase', () => {
    const short = computeStampLayout(2000, 1500, [{ text: '2024', role: 'primary' }], {
      measureText: measure,
    })
    const long = computeStampLayout(
      2000,
      1500,
      [
        { text: 'June 15, 2024', role: 'primary' },
        {
          text: 'A very long note that must wrap over several lines instead of overflowing the information bar',
          role: 'secondary',
        },
      ],
      { measureText: measure },
    )
    expect(long.barHeight).toBeGreaterThan(short.barHeight)
    expect(long.canvasHeight).toBe(1500 + long.barHeight)
  })

  it('clamps font size for tiny and huge images', () => {
    const tiny = computeStampLayout(200, 100, [{ text: 'Hi', role: 'primary' }], { measureText: measure })
    expect(tiny.primaryFontSize).toBe(18)
    const huge = computeStampLayout(12000, 8000, [{ text: 'Hi', role: 'primary' }], { measureText: measure })
    expect(huge.primaryFontSize).toBe(72)
  })

  it('never puts text inside the photo area', () => {
    const layout = computeStampLayout(2000, 1500, [{ text: 'June 15, 2024', role: 'primary' }], {
      measureText: measure,
    })
    for (const line of layout.lines) {
      expect(line.baseline).toBeGreaterThan(0)
      expect(line.baseline).toBeLessThanOrEqual(layout.barHeight)
    }
  })
})
