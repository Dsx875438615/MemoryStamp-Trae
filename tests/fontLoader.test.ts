import { describe, expect, it } from 'vitest'
import { planTemplateFontRequests } from '../src/features/render/fontLoader'
import type { StampTextGroup } from '../src/features/render/layout'

const group = (text: string, role: StampTextGroup['role'], field: StampTextGroup['field']): StampTextGroup => ({ text, role, field })

describe('template font request plan', () => {
  it('does not request ordinary fonts for Retro', () => {
    expect(planTemplateFontRequests('retro', [group('2026.06.18', 'primary', 'date')])).toEqual([])
  })

  it('selects serif and matching CJK fallback for Gallery text', () => {
    const requests = planTemplateFontRequests('gallery', [
      group('June 18, 2026 京都', 'primary', 'date'),
      group('Kyoto, Japan', 'secondary', 'location'),
    ])
    expect(requests.map(({ family, style, weight }) => [family, style, weight])).toEqual([
      ['Noto Serif', 'normal', 500],
      ['Noto Serif SC', 'normal', 500],
      ['Noto Serif', 'normal', 400],
    ])
    expect(requests.find((request) => request.family === 'Noto Serif SC')?.text).toContain('京')
  })

  it('uses Comic Neue italic for Instant English and Noto Sans SC for Chinese', () => {
    const requests = planTemplateFontRequests('instant', [
      group('Mia’s first trip', 'primary', 'nickname'),
      group('京都 · 2026年6月18日', 'secondary', 'location'),
    ])
    expect(requests.map(({ family, style, weight }) => [family, style, weight])).toEqual([
      ['Comic Neue', 'italic', 400],
      ['Lato', 'normal', 400],
      ['Noto Sans SC', 'normal', 400],
    ])
  })

  it('prepares the actual CJK fallback for an Instant Chinese-only note', () => {
    const requests = planTemplateFontRequests('instant', [
      group('米娅的京都之旅', 'secondary', 'note'),
    ])
    expect(requests.map(({ family, style, weight }) => [family, style, weight])).toEqual([
      ['Noto Sans SC', 'normal', 400],
    ])
    expect(requests[0].text).toBe('米娅的京都之旅')
  })

  it('loads only a template’s used roles and both split Milestone font families', () => {
    const milestone = planTemplateFontRequests('milestone', [group('8 months', 'primary', 'age')])
    expect(milestone.map(({ family, weight }) => [family, weight])).toEqual([
      ['Noto Serif', 600],
      ['Lato', 400],
    ])
    expect(planTemplateFontRequests('signature', []).length).toBe(0)
  })

  it('keeps CJK punctuation with its note and never requests a Latin font for emoji alone', () => {
    const requests = planTemplateFontRequests('instant', [group('看海，出发！', 'secondary', 'note')])
    expect(requests.map(r => r.family)).toEqual(['Noto Sans SC'])
    expect(requests[0].text).toContain('，')
    expect(planTemplateFontRequests('instant', [group('🌊', 'secondary', 'note')])).toEqual([])
  })

  it('preserves Latin extended and combines duplicate glyph requests', () => {
    const requests = planTemplateFontRequests('signature', [
      group('Łódź 2026', 'primary', 'location'),
      group('Łódź', 'primary', 'nickname'),
    ])
    expect(requests).toHaveLength(1)
    expect(requests[0].text).toContain('Ł')
    expect(requests[0].weight).toBe(700)
  })
})
