export type TemplateId = 'minimal-white' | 'warm-diary' | 'dark-film'

export interface TemplateStyle {
  id: TemplateId
  label: string
  description: string
  background: string
  primary: string
  secondary: string
  divider: string
  fontFamily: string
  letterSpacing: number
}

export const TEMPLATES: Record<TemplateId, TemplateStyle> = {
  'minimal-white': {
    id: 'minimal-white',
    label: 'Minimal White',
    description: 'Clean and quiet',
    background: '#ffffff',
    primary: '#2b2b2b',
    secondary: '#8b8b8b',
    divider: '#ececec',
    fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    letterSpacing: 0.2,
  },
  'warm-diary': {
    id: 'warm-diary',
    label: 'Warm Diary',
    description: 'Soft and nostalgic',
    background: '#f7efe2',
    primary: '#57402c',
    secondary: '#a08a73',
    divider: '#e8d9c4',
    fontFamily: 'Georgia, "Iowan Old Style", "Times New Roman", "PingFang SC", "Songti SC", "Microsoft YaHei", "Noto Serif CJK SC", serif',
    letterSpacing: 0.3,
  },
  'dark-film': {
    id: 'dark-film',
    label: 'Dark Film',
    description: 'Modern and cinematic',
    background: '#191919',
    primary: '#f4f1ea',
    secondary: '#a39c90',
    divider: '#333333',
    fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    letterSpacing: 0.6,
  },
}

export const TEMPLATE_LIST: TemplateStyle[] = [
  TEMPLATES['minimal-white'],
  TEMPLATES['warm-diary'],
  TEMPLATES['dark-film'],
]
