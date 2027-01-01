import type { StampTextGroup } from './layout'

/**
 * CR-005 — 八种水印模板注册中心
 *
 * 旧 ID 迁移：
 *   minimal-white  → signature
 *   warm-diary     → diary
 *   dark-film      → cinema
 *
 * 版式参数一律以短边 S = min(W, H) 的百分比给出。
 * 底栏 paddingY 为下限，长文字会自动增高栏位。
 */

export type TemplateId =
  | 'signature'
  | 'gallery'
  | 'instant'
  | 'diary'
  | 'cinema'
  | 'milestone'
  | 'postcard'
  | 'retro'

export const TEMPLATE_IDS: TemplateId[] = [
  'signature',
  'gallery',
  'instant',
  'diary',
  'cinema',
  'milestone',
  'postcard',
  'retro',
]

/** 仅用于偏好迁移的旧 ID 集合。 */
const LEGACY_MAP: Readonly<Record<string, TemplateId>> = {
  'minimal-white': 'signature',
  'warm-diary': 'diary',
  'dark-film': 'cinema',
}

export function normalizeTemplateId(value: unknown): TemplateId {
  if (typeof value !== 'string') return 'signature'
  if ((TEMPLATE_IDS as readonly string[]).includes(value)) return value as TemplateId
  const mapped = LEGACY_MAP[value]
  if (mapped) return mapped
  return 'signature'
}

export type TemplateKind = 'outer-frame' | 'retro-overlay'

export type FontRole = 'primary' | 'secondary' | 'diary-italic' | 'gallery-serif' | 'milestone-number' | 'milestone-unit' | 'milestone-secondary' | 'postcard-title' | 'postcard-secondary' | 'cinema-primary' | 'cinema-secondary' | 'instant-handwritten'

export interface TemplateSpec {
  id: TemplateId
  kind: TemplateKind
  /** 中文名（双语字典另有完整翻译，这里仅作元数据） */
  labelZh: string
  /** 默认背景色（Retro 为日期字色） */
  defaultColor: string
  /** 侧边/顶部外边距，为短边 S 的百分比；Retro 不使用 */
  sidePaddingS?: number
  topPaddingS?: number
  /** 底栏高度下限，短边 S 的百分比；Retro 不使用 */
  barMinHeightS?: number
  /** 各角色字号为短边 S 的百分比。未列出的角色回退到 primary 或 secondary。 */
  fontSizesS: Partial<Record<FontRole, number>> & { primary: number; secondary: number }
  /** 各角色对应的字体栈 */
  fontFamilies: Partial<Record<FontRole, string>> & { primary: string; secondary: string }
  /** 底栏内边距（短边 S 百分比） */
  paddingYS?: number
  /** 文字区域独立水平安全边距（短边 S）；不改变照片外框。 */
  textPaddingXS?: number
  /** 是否启用左右双栏（Signature 特色） */
  splitColumns?: boolean
  /** 主辅文字默认自动反转（WCAG 对比度） */
  autoContrastText?: boolean
}

// Self-hosted families come before OS-specific fallbacks so the selected
// template has consistent Latin and Chinese metrics across preview/export.
const CJK_FALLBACK = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'
const SERIF_CJK_FALLBACK = '"Noto Serif SC", "Songti SC", serif'

const SANS = `"Lato", ${CJK_FALLBACK}, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`
const SERIF = `"Noto Serif", ${SERIF_CJK_FALLBACK}, Georgia, "Iowan Old Style", "Times New Roman", serif`
// Comic Neue has no CJK handwritten face in the approved asset set. Chinese
// characters use the approved Noto Sans SC fallback pending visual review.
const HANDWRITTEN = `"Comic Neue", ${CJK_FALLBACK}, "Comic Sans MS", cursive`

export const TEMPLATES: Record<TemplateId, TemplateSpec> = {
  signature: {
    id: 'signature',
    kind: 'outer-frame',
    labelZh: '专业摄影',
    defaultColor: '#FFFFFF',
    sidePaddingS: 0,
    topPaddingS: 0,
    barMinHeightS: 0.123,
    fontSizesS: { primary: 0.051, secondary: 0.045 },
    fontFamilies: { primary: SANS, secondary: SANS },
    textPaddingXS: 0.044,
    paddingYS: 0.0315,
    splitColumns: true,
    autoContrastText: true,
  },
  gallery: {
    id: 'gallery',
    kind: 'outer-frame',
    labelZh: '艺术画廊',
    defaultColor: '#FFFFFF',
    sidePaddingS: 0.065,
    topPaddingS: 0.065,
    barMinHeightS: 0.175,
    fontSizesS: { primary: 0.053, secondary: 0.041 },
    fontFamilies: { primary: SERIF, secondary: SERIF },
    textPaddingXS: 0.076,
    paddingYS: 0.0365,
    autoContrastText: true,
  },
  instant: {
    id: 'instant',
    kind: 'outer-frame',
    labelZh: '经典相纸',
    defaultColor: '#FFFCF4',
    sidePaddingS: 0.035,
    topPaddingS: 0.035,
    barMinHeightS: 0.222,
    fontSizesS: { primary: 0.072, secondary: 0.04 },
    fontFamilies: { primary: HANDWRITTEN, secondary: SANS },
    textPaddingXS: 0.055,
    paddingYS: 0.0455,
    autoContrastText: true,
  },
  diary: {
    id: 'diary',
    kind: 'outer-frame',
    labelZh: '温暖日记',
    defaultColor: '#F3E8D8',
    sidePaddingS: 0,
    topPaddingS: 0,
    barMinHeightS: 0.173,
    fontSizesS: { primary: 0.059, secondary: 0.041 },
    fontFamilies: { primary: SERIF, secondary: SANS, 'diary-italic': SERIF },
    textPaddingXS: 0.075,
    paddingYS: 0.0355,
    autoContrastText: true,
  },
  cinema: {
    id: 'cinema',
    kind: 'outer-frame',
    labelZh: '黑色电影',
    defaultColor: '#161616',
    sidePaddingS: 0,
    topPaddingS: 0.067,
    barMinHeightS: 0.128,
    fontSizesS: { primary: 0.049, secondary: 0.045 },
    fontFamilies: { primary: SANS, secondary: SANS },
    textPaddingXS: 0.04,
    paddingYS: 0.033,
    autoContrastText: true,
  },
  milestone: {
    id: 'milestone',
    kind: 'outer-frame',
    labelZh: '成长时光',
    defaultColor: '#F8F0E3',
    sidePaddingS: 0,
    topPaddingS: 0,
    barMinHeightS: 0.22,
    fontSizesS: {
      primary: 0.092,
      secondary: 0.04,
      'milestone-number': 0.092,
      'milestone-unit': 0.04,
      'milestone-secondary': 0.04,
    },
    fontFamilies: { primary: SERIF, secondary: SANS, 'milestone-number': SERIF, 'milestone-unit': SANS, 'milestone-secondary': SANS },
    textPaddingXS: 0.044,
    paddingYS: 0.039,
    autoContrastText: true,
  },
  postcard: {
    id: 'postcard',
    kind: 'outer-frame',
    labelZh: '旅行明信片',
    defaultColor: '#FFFFFF',
    sidePaddingS: 0.031,
    topPaddingS: 0.031,
    barMinHeightS: 0.179,
    fontSizesS: {
      primary: 0.072,
      secondary: 0.04,
      'postcard-title': 0.072,
      'postcard-secondary': 0.04,
    },
    fontFamilies: { primary: SANS, secondary: SANS },
    textPaddingXS: 0.05,
    paddingYS: 0.038,
    autoContrastText: true,
  },
  retro: {
    id: 'retro',
    kind: 'retro-overlay',
    labelZh: '复古胶片',
    defaultColor: '#FFAF45',
    fontSizesS: { primary: 0.0, secondary: 0.0 },
    fontFamilies: { primary: SANS, secondary: SANS },
    autoContrastText: false,
  },
}

export const TEMPLATE_LIST: TemplateSpec[] = TEMPLATE_IDS.map((id) => TEMPLATES[id])

/** 精选背景色（七种外框模板共用）。 */
export const PALETTE_COLORS = [
  '#FFFFFF',
  '#FFFCF4',
  '#F3E8D8',
  '#E3E4E6',
  '#F3E1DF',
  '#DFE8DC',
  '#DCE7EF',
  '#191919',
] as const

export const RETRO_PALETTE_COLORS = [
  '#FFAF45',
  '#FFFFFF',
  '#191919',
  '#F3E1DF',
  '#E3E4E6',
  '#DFE8DC',
  '#DCE7EF',
  '#F8F0E3',
] as const

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)
}

/** 自动决定主辅文字颜色，使背景上相对亮度对比度 ≥ 4.5:1。 */
export function pickTextColors(backgroundHex: string): { primary: string; secondary: string } {
  const rgb = parseHex(backgroundHex)
  if (!rgb) return { primary: '#161616', secondary: '#4a4a4a' }
  const bg = relativeLuminance(rgb.r, rgb.g, rgb.b)
  const contrast = (value: number) => {
    const ink = relativeLuminance(value, value, value)
    return (Math.max(bg, ink) + 0.05) / (Math.min(bg, ink) + 0.05)
  }
  // Always end each ladder at black or white, including for mid-tone custom colors.
  const dark = contrast(0) >= contrast(255)
  const choose = (values: number[]) => {
    const value = values.find(v => contrast(v) >= 4.5) ?? values[values.length - 1]
    return '#' + value.toString(16).padStart(2, '0').repeat(3)
  }
  return {
    primary: dark ? choose([30, 20, 0]) : '#ffffff',
    secondary: dark ? choose([76, 60, 40, 20, 0]) : choose([211, 226, 246, 255]),
  }
}

function parseHex(hex: string): { r: number; g: number; b: number } | null {
  if (!isValidHexColor(hex)) return null
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  }
}

function relativeLuminance(r: number, g: number, b: number): number {
  const f = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

/** 返回 Retro 点阵描边颜色（与字色相反）。 */
export function retroStrokeColor(hex: string): string {
  const parsed = parseHex(hex)
  if (!parsed) return '#000000'
  const lum = relativeLuminance(parsed.r, parsed.g, parsed.b)
  return (lum + 0.05) ** 2 >= 0.05 * 1.05 ? '#000000' : '#FFFFFF'
}

/** Shared by font preparation and Canvas. Display roles may differ from source roles. */
export function templateRuns(id: TemplateId, groups: StampTextGroup[]) {
  const items = groups.filter(g => g.text.trim())
  const first = (field: StampTextGroup['field']) => items.find(g => g.field === field)
  const head = id === 'postcard' ? first('location')
    : id === 'milestone' ? first('age')
    : (id === 'instant' && first('note')) || (id === 'signature' ? undefined : first('date') ?? items[0])
  const ordered = head ? [head, ...items.filter(g => g !== head)] : items
  return ordered.map(group => {
    const main = id === 'signature' ? group.role === 'primary' : group === head
    const chinese = /\p{Script=Han}/u.test(group.text)
    const run = (text: string, primary: boolean, family: 'Noto Serif' | 'Comic Neue' | 'Lato', weight: number, italic = false) => ({
      text, primary, family, weight, style: italic ? 'italic' as const : 'normal' as const,
    })
    let runs: ReturnType<typeof run>[]
    if (id === 'milestone' && group.field === 'age') {
      runs = group.text.split(/(\d+)/).map(part => part.trim()).filter(Boolean).map(part =>
        /^\d+$/.test(part) ? run(part, true, 'Noto Serif', 600) : run(part, false, 'Lato', 400))
    } else if (id === 'gallery') {
      runs = [run(group.text, main, 'Noto Serif', main ? 500 : 400)]
    } else if (id === 'diary' && main) {
      runs = [run(group.text, true, 'Noto Serif', 400, !chinese)]
    } else if (id === 'instant' && main) {
      // Comic Neue only has an italic asset. Use upright sans for CJK-only captions.
      const script = !chinese || /\p{Script=Latin}/u.test(group.text)
      runs = [run(group.text, true, script ? 'Comic Neue' : 'Lato', 400, script)]
    } else {
      runs = [run(group.text, main, 'Lato', main ? 700 : 400)]
    }
    return { group, runs }
  })
}

export type TemplateRun = ReturnType<typeof templateRuns>[number]['runs'][number]

export function runFont(run: TemplateRun): string {
  const stack = run.family === 'Noto Serif' ? SERIF : run.family === 'Comic Neue' ? HANDWRITTEN : SANS
  return `${run.style} ${run.weight} ${stack}`
}
