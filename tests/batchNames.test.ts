import { describe, expect, it } from 'vitest'
import {
  ZIP_GROUP_SIZE,
  assignUniqueExportNames,
  buildPartZipName,
  chunkEvenly,
  planZipParts,
} from '@/features/batch/names'

describe('batch naming and grouping', () => {
  it('groups 100 photos into four parts of 25', () => {
    const photos = Array.from({ length: 100 }, (_, index) => `photo-${index}`)
    const parts = planZipParts(photos)
    expect(parts).toHaveLength(4)
    expect(parts.map((part) => part.items.length)).toEqual([25, 25, 25, 25])
    expect(parts.map((part) => part.name)).toEqual([
      'memorystamp-part-01.zip',
      'memorystamp-part-02.zip',
      'memorystamp-part-03.zip',
      'memorystamp-part-04.zip',
    ])
  })

  it('handles a remainder group', () => {
    expect(chunkEvenly([1, 2, 3], 2)).toEqual([[1, 2], [3]])
    expect(ZIP_GROUP_SIZE).toBe(25)
    expect(buildPartZipName(10)).toBe('memorystamp-part-10.zip')
  })

  it('de-duplicates identical source filenames', () => {
    const names = assignUniqueExportNames(['IMG_0001.HEIC', 'IMG_0001.HEIC', 'IMG_0001.jpg'])
    expect(names).toEqual([
      'IMG_0001_memorystamp.jpg',
      'IMG_0001_memorystamp-2.jpg',
      'IMG_0001_memorystamp-3.jpg',
    ])
    expect(new Set(names).size).toBe(3)
  })

  it('never returns an empty group', () => {
    expect(planZipParts([])).toEqual([])
  })
})
