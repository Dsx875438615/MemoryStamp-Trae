import { resolveDrawFaces } from './fontRoles'
import { TEMPLATES, type TemplateId } from './templates'
import type { StampTextGroup } from './layout'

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

/** Pure plan used by the browser loader and its unit tests. */
export function planTemplateFontRequests(template: TemplateId, groups: StampTextGroup[]): FontRequest[] {
  // resolveDrawFaces is the shared source of truth with renderStamp: it returns
  // exactly the self-hosted faces (Milestone unit split + CJK fallback included)
  // that the canvas will draw with, so preparation always matches drawing.
  const faces = resolveDrawFaces(TEMPLATES[template], groups)
  if (faces.length === 0) return []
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
  for (const face of faces) add(face.family, face.style, face.weight, face.text)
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

function fontFamilyHasError(family: FontFamily): boolean {
  if (typeof document === 'undefined' || !document.fonts) return false
  const normalized = family.toLowerCase()
  for (const face of document.fonts) {
    if (face.family.replace(/^["']|["']$/g, '').toLowerCase() === normalized && face.status === 'error') return true
  }
  return false
}

function ensureFont(request: FontRequest): Promise<FontFace[]> {
  const descriptor = `${request.style} ${request.weight} 16px "${request.family}"`
  const key = `${descriptor}|${request.text}`
  let pending = fontCache.get(key)
  if (!pending) {
    pending = ensureCss(request.family)
      .then(() => document.fonts.load(descriptor, request.text))
      // FONT-04 split:
      //  - class A (a self-hosted face genuinely failed to load: network/CSS
      //    error, FontFace status 'error') must stay explicit and block render;
      //  - class B (the face loaded fine but covers none of the requested
      //    glyphs, so load() resolves empty) is NOT a failure — the canvas falls
      //    back to the system stack. Rejections cover the first; the empty-result
      //    + errored-face check below covers the abort-resolves-empty variant.
      .then((faces) => {
        const loaded = faces.filter((face) => face.status === 'loaded')
        if (loaded.length === 0 && fontFamilyHasError(request.family)) {
          throw new Error('No matching self-hosted font face was loaded.')
        }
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
