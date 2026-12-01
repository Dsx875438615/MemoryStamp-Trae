import { describe, expect, it } from 'vitest'
import { sortPhotos, type PhotoSortMode } from '../src/features/import/sortPhotos'

type Item = { id: string; date?: string }

const photos: Item[] = [
  { id: 'a', date: '2024-06-15' },
  { id: 'no-date-1' },
  { id: 'b', date: '2023-01-02' },
  { id: 'c', date: '2024-06-15' },
  { id: 'no-date-2' },
]
const dateOf = (photo: Item) => photo.date

describe('photo strip sorting (PRD §6.2)', () => {
  it('keeps import order by default and does not mutate the source', () => {
    const copy = [...photos]
    expect(sortPhotos(photos, 'import', dateOf).map((p) => p.id)).toEqual(copy.map((p) => p.id))
    expect(photos).toEqual(copy)
  })

  const cases: Array<[PhotoSortMode, string[]]> = [
    ['date-asc', ['b', 'a', 'c', 'no-date-1', 'no-date-2']],
    ['date-desc', ['a', 'c', 'b', 'no-date-1', 'no-date-2']],
  ]
  for (const [mode, expected] of cases) {
    it(`${mode} sorts dates stably and puts undated photos last`, () => {
      expect(sortPhotos(photos, mode, dateOf).map((p) => p.id)).toEqual(expected)
    })
  }
})
