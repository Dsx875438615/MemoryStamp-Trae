export type EnglishAlias = { name: string; alternateId: number }
export type DisplayName = { name: string; nameSource: 'preferred_english' | 'geonames_main' | 'ascii_fallback' }
export function choosePreferredEnglishAlias(previous: EnglishAlias | undefined, name: string, alternateId: number): EnglishAlias | undefined
export function selectDisplayName(mainName: string | undefined, asciiName: string | undefined, preferredEnglishAlias?: string): DisplayName
