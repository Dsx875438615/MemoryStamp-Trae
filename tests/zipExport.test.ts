import { describe, expect, it } from 'vitest'
import { unzipSync } from 'fflate'
import {
  buildZipFileName,
  zipFilesFallback,
  zipJpegFallback,
} from '@/features/export/zipExport'

describe('single-photo ZIP', () => {
  it('creates a ZIP containing the JPEG under its export filename', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9, 1, 2, 3, 4])
    const zip = zipJpegFallback(jpeg, 'holiday_memorystamp.jpg')
    const entries = unzipSync(zip)
    expect(Object.keys(entries)).toEqual(['holiday_memorystamp.jpg'])
    expect(Array.from(entries['holiday_memorystamp.jpg'])).toEqual(Array.from(jpeg))
  })

  it('names the archive by capture month when a date exists', () => {
    expect(buildZipFileName('2024-06-15')).toBe('memorystamp-2024-06.zip')
    expect(buildZipFileName(undefined)).toBe('memorystamp-export.zip')
    expect(buildZipFileName('not-a-date')).toBe('memorystamp-export.zip')
  })
})

describe('group ZIP', () => {
  it('packs multiple named JPEGs without collisions', () => {
    const files = [
      { name: 'a_memorystamp.jpg', bytes: new Uint8Array([1, 2, 3]) },
      { name: 'b_memorystamp.jpg', bytes: new Uint8Array([4, 5, 6]) },
    ]
    const entries = unzipSync(zipFilesFallback(files))
    expect(Object.keys(entries).sort()).toEqual(['a_memorystamp.jpg', 'b_memorystamp.jpg'])
    expect(Array.from(entries['a_memorystamp.jpg'])).toEqual([1, 2, 3])
    expect(Array.from(entries['b_memorystamp.jpg'])).toEqual([4, 5, 6])
  })
})
