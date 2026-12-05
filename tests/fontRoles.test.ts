/**
 * A4.1 — 共享字体角色解析回归（纯函数，node 可跑）。
 * 锁定"字体准备 = 实际绘制"的不变量，以及 FONT-01/02/03 的修复。
 */
import { describe, expect, it } from 'vitest'
import { TEMPLATES } from '../src/features/render/templates'
import { resolveDrawFaces, resolveDrawRole } from '../src/features/render/fontRoles'
import { planTemplateFontRequests } from '../src/features/render/fontLoader'
import type { StampTextGroup } from '../src/features/render/layout'

const g = (text: string, role: 'primary' | 'secondary', field: string): StampTextGroup => ({ text, role, field } as StampTextGroup)

const planFamilies = (template: Parameters<typeof planTemplateFontRequests>[0], groups: StampTextGroup[]) =>
  planTemplateFontRequests(template, groups).map((r) => `${r.family} ${r.style} ${r.weight}`)

describe('A4.1 shared font role resolution', () => {
  it('FONT-01: instant date + note prepares Lato (date) and Comic Neue italic (note)', () => {
    const groups = [g('June 18, 2026', 'primary', 'date'), g('Our trip', 'secondary', 'note')]
    expect(planFamilies('instant', groups)).toEqual(expect.arrayContaining(['Lato normal 500', 'Comic Neue italic 400']))
  })

  it('FONT-01: instant date-only still prepares Comic Neue (no Lato needed)', () => {
    const groups = [g('June 18, 2026', 'primary', 'date')]
    const fams = planFamilies('instant', groups)
    expect(fams).toContain('Comic Neue italic 500')
    expect(fams.some((f) => f.startsWith('Lato'))).toBe(false)
  })

  it('FONT-01: instant note-only prepares Comic Neue italic 400', () => {
    const groups = [g('Our trip', 'secondary', 'note')]
    expect(planFamilies('instant', groups)).toContain('Comic Neue italic 400')
  })

  it('FONT-02: postcard location (secondary role) is prepared at drawn title weight 600', () => {
    const groups = [g('Kyoto, Japan', 'secondary', 'location')]
    expect(planFamilies('postcard', groups)).toContain('Lato normal 600')
  })

  it('FONT-02: postcard location + date prepares Lato 600 (title) and Lato 400 (aux)', () => {
    const groups = [g('June 18, 2026', 'primary', 'date'), g('Kyoto', 'secondary', 'location')]
    const fams = planFamilies('postcard', groups)
    expect(fams).toEqual(expect.arrayContaining(['Lato normal 600', 'Lato normal 400']))
  })

  it('FONT-03: milestone with age prepares Noto Serif 600 (number) and Lato 400 (unit)', () => {
    const groups = [g('2 Years, 4 Months, 3 Days', 'primary', 'age')]
    expect(planFamilies('milestone', groups)).toEqual(expect.arrayContaining(['Noto Serif normal 600', 'Lato normal 400']))
  })

  it('FONT-03: milestone without age prepares primary date at drawn weight 600', () => {
    const groups = [g('June 18, 2026', 'primary', 'date')]
    expect(planFamilies('milestone', groups)).toContain('Lato normal 600')
  })

  it('prepare plan is derived from the same resolveDrawFaces used by the draw path', () => {
    const groups = [
      g('June 18, 2026', 'primary', 'date'),
      g('Our first trip', 'secondary', 'note'),
      g('Kyoto', 'secondary', 'location'),
    ]
    for (const id of ['signature', 'gallery', 'instant', 'diary', 'cinema', 'milestone', 'postcard'] as const) {
      const spec = TEMPLATES[id]
      const faces = resolveDrawFaces(spec, groups)
      const plan = planTemplateFontRequests(id, groups)
      // Every requested plan family|style|weight must come from resolveDrawFaces.
      for (const req of plan) {
        expect(faces.some((f) => f.family === req.family && f.style === req.style && f.weight === req.weight)).toBe(true)
      }
    }
  })

  it('retro never resolves or prepares any web font', () => {
    const groups = [g('2026-06-18', 'primary', 'date'), g('🎂', 'secondary', 'note')]
    expect(resolveDrawFaces(TEMPLATES.retro, groups)).toEqual([])
    expect(planTemplateFontRequests('retro', groups)).toEqual([])
  })

  it('CJK fallback is added for covered scripts and keeps serif/sans pairing', () => {
    expect(planFamilies('gallery', [g('宝宝', 'primary', 'note')])).toContain('Noto Serif SC normal 500')
    expect(planFamilies('signature', [g('宝宝', 'primary', 'date')])).toContain('Noto Sans SC normal 400')
  })

  it('resolveDrawRole matches the documented draw decisions across templates', () => {
    const withNote = [g('d', 'primary', 'date'), g('n', 'secondary', 'note')]
    expect(resolveDrawRole(TEMPLATES.instant, withNote[0], withNote)).toMatchObject({ roleKey: 'secondary', weight: 500 })
    expect(resolveDrawRole(TEMPLATES.instant, withNote[1], withNote)).toMatchObject({ roleKey: 'primary', weight: 400 })

    const withLoc = [g('d', 'primary', 'date'), g('Tokyo', 'secondary', 'location')]
    expect(resolveDrawRole(TEMPLATES.postcard, withLoc[1], withLoc)).toMatchObject({ roleKey: 'postcard-title', weight: 600 })

    const withAge = [g('1 Year', 'primary', 'age'), g('d', 'primary', 'date')]
    expect(resolveDrawRole(TEMPLATES.milestone, withAge[0], withAge)).toMatchObject({ roleKey: 'milestone-number', weight: 600 })
    expect(resolveDrawRole(TEMPLATES.milestone, withAge[1], withAge)).toMatchObject({ roleKey: 'milestone-secondary', weight: 400 })
  })
})
