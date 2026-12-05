import type { StampTextGroup } from './layout'
import type { TemplateId } from './templates'

type FontFamily = 'Lato' | 'Noto Serif' | 'Comic Neue' | 'Noto Sans SC' | 'Noto Serif SC'
type FontStyle = 'normal' | 'italic'

export interface FontRequest {
  family: FontFamily
  weight: number
  style: FontStyle
  text: string
}

const cssLoaders: Record<FontFamily, () => Promise<unknown>> = {
  Lato: () => import('./fonts/lato/faces.css'),
  'Noto Serif': () => import('./fonts/noto-serif/faces.css'),
  'Comic Neue': () => import('./fonts/comic-neue/faces.css'),
  'Noto Sans SC': () => import('./fonts/noto-sans-sc/faces.css'),
  'Noto Serif SC': () => import('./fonts/noto-serif-sc/faces.css'),
}

const cssCache = new Map<FontFamily, Promise<void>>()
const fontCache = new Map<string, Promise<FontFace[]>>()
const CJK_CHARACTER = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Bopomofo}/u
const LATIN_CHARACTER = /\p{Script=Latin}|\p{Number}|\p{Punctuation}|\p{Symbol}|\p{White_Space}/u

function matchingText(text: string, family: FontFamily): string {
  const pattern = family === 'Noto Sans SC' || family === 'Noto Serif SC'
    ? CJK_CHARACTER
    : LATIN_CHARACTER
  return Array.from(new Set(Array.from(text).filter((char) => pattern.test(char)))).join('')
}

function familyFor(template: TemplateId, group: StampTextGroup): { family: FontFamily; style: FontStyle; weight: number } {
  if (template === 'gallery') return { family: 'Noto Serif', style: 'normal', weight: group.role === 'primary' ? 500 : 400 }
  if (template === 'instant') {
    // layoutOuterFrame promotes note to the handwritten primary role regardless
    // of its structured source role. Prepare the same face that renderStamp uses.
    const primary = group.role === 'primary' || group.field === 'note'
    return {
      family: primary ? 'Comic Neue' : 'Lato',
      style: primary ? 'italic' : 'normal',
      weight: group.role === 'primary' ? 500 : 400,
    }
  }
  if (template === 'diary') return {
    family: group.role === 'primary' ? 'Noto Serif' : 'Lato',
    style: group.role === 'primary' ? 'italic' : 'normal',
    weight: 400,
  }
  if (template === 'milestone' && group.field === 'age') {
    return { family: 'Noto Serif', style: 'normal', weight: 600 }
  }
  if (template === 'postcard' && group.role === 'primary') return { family: 'Lato', style: 'normal', weight: 600 }
  return { family: 'Lato', style: 'normal', weight: group.role === 'primary' ? 500 : 400 }
}

/** Pure plan used by the browser loader and its unit tests. */
export function planTemplateFontRequests(template: TemplateId, groups: StampTextGroup[]): FontRequest[] {
  if (template === 'retro' || groups.length === 0) return []
  const requests = new Map<string, FontRequest>()
  const add = (family: FontFamily, style: FontStyle, weight: number, text: string) => {
    const relevantText = matchingText(text, family)
    if (!relevantText) return
    const key = `${family}|${style}|${weight}`
    const current = requests.get(key)
    requests.set(key, {
      family,
      style,
      weight,
      text: current ? Array.from(new Set([...current.text, ...relevantText])).join('') : relevantText,
    })
  }

  for (const group of groups) {
    const { family, style, weight } = familyFor(template, group)
    add(family, style, weight, group.text)
    // Milestone splits an age group into a Noto Serif number and a Lato unit.
    if (template === 'milestone' && group.field === 'age') add('Lato', 'normal', 400, group.text)
    if (CJK_CHARACTER.test(group.text)) {
      const cjkFamily = family === 'Noto Serif' ? 'Noto Serif SC' : 'Noto Sans SC'
      add(cjkFamily, 'normal', cjkFamily === 'Noto Serif SC' ? weight : 400, group.text)
    }
  }
  return [...requests.values()]
}

function ensureCss(family: FontFamily): Promise<void> {
  let pending = cssCache.get(family)
  if (!pending) {
    pending = cssLoaders[family]().then(() => undefined).catch((error) => {
      cssCache.delete(family)
      throw new Error(`The self-hosted ${family} font stylesheet could not be loaded.`, { cause: error })
    })
    cssCache.set(family, pending)
  }
  return pending
}

function ensureFont(request: FontRequest): Promise<FontFace[]> {
  const descriptor = `${request.style} ${request.weight} 16px "${request.family}"`
  const key = `${descriptor}|${request.text}`
  let pending = fontCache.get(key)
  if (!pending) {
    pending = ensureCss(request.family)
      .then(() => document.fonts.load(descriptor, request.text))
      .then((faces) => {
        const loaded = faces.filter((face) => face.status === 'loaded')
        if (loaded.length === 0) throw new Error('No matching self-hosted font face was loaded.')
        return loaded
      })
      .catch((error) => {
        fontCache.delete(key)
        throw new Error(`The self-hosted ${request.family} font could not be prepared.`, { cause: error })
      })
    fontCache.set(key, pending)
    // Keep the cache bounded during long editing sessions. The browser retains loaded faces.
    if (fontCache.size > 512) fontCache.delete(fontCache.keys().next().value as string)
  }
  return pending
}

export interface PreparedFontReport {
  family: FontFamily
  weight: number
  style: FontStyle
  faces: Array<{
    family: string
    weight: string
    style: string
    status: FontFaceLoadStatus
    weightResolution: 'exact' | 'nearest-available'
  }>
}

function descriptorContainsWeight(descriptor: string, requestedWeight: number): boolean {
  const weights = descriptor.trim().split(/\s+/).map(Number)
  if (weights.length === 1) return weights[0] === requestedWeight
  return weights.length === 2 && requestedWeight >= weights[0] && requestedWeight <= weights[1]
}

/**
 * Loads only faces needed by the selected template and actual stamp text.
 * CSS unicode-range sharding defers individual glyph resources until used.
 */
export async function prepareTemplateFonts(template: TemplateId, groups: StampTextGroup[]): Promise<PreparedFontReport[]> {
  const requests = planTemplateFontRequests(template, groups)
  if (requests.length === 0) return [] // Retro is bitmap-only and never loads a web font.
  if (typeof document === 'undefined' || !document.fonts) {
    throw new Error('This browser cannot prepare the required self-hosted fonts.')
  }
  const loaded = await Promise.all(requests.map(async (request) => ({ request, faces: await ensureFont(request) })))
  return loaded.map(({ request, faces }) => ({
    family: request.family,
    weight: request.weight,
    style: request.style,
    faces: faces.map((face) => ({
      family: face.family,
      weight: face.weight,
      style: face.style,
      status: face.status,
      weightResolution: descriptorContainsWeight(face.weight, request.weight) ? 'exact' : 'nearest-available',
    })),
  }))
}
