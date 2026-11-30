import { describe, expect, it } from 'vitest'
import { getOrientationTransform, normalizeOrientation } from '@/features/render/orientation'

describe('EXIF orientation', () => {
  it('keeps width and height for orientations 1–4', () => {
    for (const orientation of [1, 2, 3, 4]) {
      const t = getOrientationTransform(orientation, 4000, 3000)
      expect(t.swapAxes).toBe(false)
      expect(t.outputWidth).toBe(4000)
      expect(t.outputHeight).toBe(3000)
    }
  })

  it('swaps width and height for orientations 5–8', () => {
    for (const orientation of [5, 6, 7, 8]) {
      const t = getOrientationTransform(orientation, 4000, 3000)
      expect(t.swapAxes).toBe(true)
      expect(t.outputWidth).toBe(3000)
      expect(t.outputHeight).toBe(4000)
    }
  })

  it('maps orientation 6 to a 90° clockwise rotation', () => {
    expect(getOrientationTransform(6, 400, 300).matrix).toEqual([0, 1, -1, 0, 300, 0])
  })

  it('maps orientation 8 to a 90° counter-clockwise rotation', () => {
    expect(getOrientationTransform(8, 400, 300).matrix).toEqual([0, -1, 1, 0, 0, 400])
  })

  it('maps orientation 3 to a 180° rotation', () => {
    expect(getOrientationTransform(3, 400, 300).matrix).toEqual([-1, 0, 0, -1, 400, 300])
  })

  it('falls back to normal for missing or invalid values', () => {
    expect(normalizeOrientation(undefined)).toBe(1)
    expect(normalizeOrientation(0)).toBe(1)
    expect(normalizeOrientation(9)).toBe(1)
    expect(normalizeOrientation('6')).toBe(6)
    expect(getOrientationTransform(99, 10, 20).outputWidth).toBe(10)
  })
})
