/**
 * Shared font-role resolution (A4.1).
 *
 * The root cause of FONT-01..FONT-03 was that "which font face a group is drawn
 * with" was decided twice: once in renderStamp (actual Canvas drawing) and once
 * in fontLoader (preparation). The two heuristics drifted, so cold-cache first
 * render sometimes prepared a face that was never drawn (and missed the face
 * that was). This module is the single source of truth: both the draw path and
 * the prepare path read from here.
 *
 * The decisions intentionally mirror the historical draw behaviour exactly, so
 * visuals do not change — only preparation becomes consistent with drawing.
 * Retro is bitmap-only and never resolves any face here.
 */
import type { StampTextGroup } from './layout'
import type { FontRole, TemplateSpec } from './templates'

/** Self-hosted family keys loadable through the cssLoaders map. */
export type BaseFamily = 'Lato' | 'Noto Serif' | 'Comic Neue' | 'Noto Sans SC' | 'Noto Serif SC'
export type FontStyle = 'normal' | 'italic'

export interface ResolvedDrawRole {
  /** FontRole key used to look up the canvas font stack and declared face. */
  roleKey: FontRole
  /** Canvas font weight actually applied to this group. */
  weight: number
}

export interface DrawFace {
  family: BaseFamily
  style: FontStyle
  weight: number
  text: string
}

const CJK_CHARACTER = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Bopomofo}/u

const hasNote = (groups: StampTextGroup[]) => groups.some((g) => g.field === 'note')
const hasAge = (groups: StampTextGroup[]) => groups.some((g) => g.field === 'age')
const hasLocation = (groups: StampTextGroup[]) => groups.some((g) => g.field === 'location')

/**
 * Resolve the font role + weight a group is actually drawn with for a template.
 * Both renderStamp (drawing) and fontLoader (preparation) use this, so the
 * prepared face always matches the drawn face.
 */
export function resolveDrawRole(spec: TemplateSpec, group: StampTextGroup, groups: StampTextGroup[]): ResolvedDrawRole {
  const isPrimary = group.role === 'primary'
  switch (spec.id) {
    case 'gallery':
      return { roleKey: isPrimary ? 'gallery-serif' : 'secondary', weight: isPrimary ? 500 : 400 }
    case 'instant': {
      const roleKey: FontRole = hasNote(groups) ? (group.field === 'note' ? 'primary' : 'secondary') : group.role
      return { roleKey, weight: isPrimary ? 500 : 400 }
    }
    case 'diary':
      return { roleKey: isPrimary ? 'diary-italic' : 'secondary', weight: 400 }
    case 'cinema':
      return { roleKey: isPrimary ? 'cinema-primary' : 'cinema-secondary', weight: isPrimary ? 500 : 400 }
    case 'milestone': {
      if (hasAge(groups)) {
        if (group.field === 'age') return { roleKey: 'milestone-number', weight: 600 }
        return { roleKey: 'milestone-secondary', weight: 400 }
      }
      return { roleKey: 'milestone-secondary', weight: isPrimary ? 600 : 400 }
    }
    case 'postcard': {
      if (hasLocation(groups)) {
        if (group.field === 'location') return { roleKey: 'postcard-title', weight: 600 }
        return { roleKey: 'postcard-secondary', weight: 400 }
      }
      return { roleKey: 'postcard-secondary', weight: 400 }
    }
    case 'signature':
    default:
      return { roleKey: group.role, weight: isPrimary ? 500 : 400 }
  }
}

function cjkFamilyFor(baseFamily: BaseFamily): BaseFamily {
  return baseFamily === 'Noto Serif' ? 'Noto Serif SC' : 'Noto Sans SC'
}

/**
 * Flat list of self-hosted faces that must be ready before drawing these groups.
 * Includes the Milestone age unit split (number is Noto Serif, unit is Lato)
 * and the CJK fallback for any group whose text contains CJK. FontLoader turns
 * this into the load plan; it mirrors exactly what renderStamp will draw.
 */
export function resolveDrawFaces(spec: TemplateSpec, groups: StampTextGroup[]): DrawFace[] {
  const out: DrawFace[] = []
  if (spec.id === 'retro') return out
  for (const group of groups) {
    const { roleKey, weight } = resolveDrawRole(spec, group, groups)
    const base = spec.fontFaces?.[roleKey]
    if (!base) continue
    out.push({ family: base.family, style: base.style, weight, text: group.text })
    // Milestone renders the age number in Noto Serif and the age unit in Lato.
    if (spec.id === 'milestone' && group.field === 'age') {
      out.push({ family: 'Lato', style: 'normal', weight: 400, text: group.text })
    }
    if (CJK_CHARACTER.test(group.text)) {
      const cjkFamily = cjkFamilyFor(base.family)
      // Noto Sans SC is a variable face (100-900); loading it at 400 covers every
      // drawn weight. Noto Serif SC ships discrete 400/700, so match the draw weight.
      const cjkWeight = cjkFamily === 'Noto Serif SC' ? weight : 400
      out.push({ family: cjkFamily, style: 'normal', weight: cjkWeight, text: group.text })
    }
  }
  return out
}
