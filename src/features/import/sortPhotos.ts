export type PhotoSortMode = 'import' | 'date-asc' | 'date-desc'

/**
 * Sort photos for the thumbnail strip without mutating the source array.
 * Import order is preserved as the stable tie-break; photos without a
 * trustworthy date always sort last, in both date directions (PRD §6.2).
 */
export function sortPhotos<T>(
  photos: readonly T[],
  mode: PhotoSortMode,
  dateOf: (photo: T) => string | undefined,
): T[] {
  const indexed = photos.map((photo, index) => ({ photo, index }))
  indexed.sort((a, b) => {
    if (mode === 'import') return a.index - b.index
    const aDate = dateOf(a.photo)
    const bDate = dateOf(b.photo)
    if (!aDate && !bDate) return a.index - b.index
    if (!aDate) return 1
    if (!bDate) return -1
    const comparison = aDate.localeCompare(bDate)
    if (comparison !== 0) return mode === 'date-asc' ? comparison : -comparison
    return a.index - b.index
  })
  return indexed.map((entry) => entry.photo)
}
