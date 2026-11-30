import { buildExportFileName } from '@/utils/fileRules'

export const ZIP_GROUP_SIZE = 25

export function chunkEvenly<T>(items: readonly T[], size = ZIP_GROUP_SIZE): T[][] {
  if (size <= 0) throw new Error('Chunk size must be positive.')
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size))
  return chunks
}

/** 1-based group index -> memorystamp-part-01.zip */
export function buildPartZipName(index: number): string {
  return `memorystamp-part-${String(index).padStart(2, '0')}.zip`
}

/**
 * Give every exported photo a unique `_memorystamp.jpg` name. Duplicate source
 * names (common with phone exports) get -2, -3, ... instead of overwriting.
 */
export function assignUniqueExportNames(originalFileNames: readonly string[]): string[] {
  const used = new Set<string>()
  return originalFileNames.map((original) => {
    const base = buildExportFileName(original)
    if (!used.has(base)) {
      used.add(base)
      return base
    }
    const stem = base.replace(/\.jpg$/i, '')
    let counter = 2
    let candidate = `${stem}-${counter}.jpg`
    while (used.has(candidate)) {
      counter += 1
      candidate = `${stem}-${counter}.jpg`
    }
    used.add(candidate)
    return candidate
  })
}

export interface ZipPartPlan<T> {
  index: number
  name: string
  items: T[]
}

export function planZipParts<T>(items: readonly T[], size = ZIP_GROUP_SIZE): ZipPartPlan<T>[] {
  return chunkEvenly(items, size).map((group, index) => ({
    index: index + 1,
    name: buildPartZipName(index + 1),
    items: group,
  }))
}
