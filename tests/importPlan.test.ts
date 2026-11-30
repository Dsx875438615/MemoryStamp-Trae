import { describe, expect, it } from 'vitest'
import { planImport } from '@/features/import/importPlan'
import { MAX_PHOTOS_PER_SESSION } from '@/utils/fileRules'

const file = (name: string, type = 'image/jpeg', size = 1000) => ({ name, type, size })

describe('planImport', () => {
  it('accepts supported files and keeps rejected ones separate', () => {
    const plan = planImport(0, [
      file('a.jpg'),
      file('b.png', 'image/png'),
      file('c.heic', 'image/heic'),
      file('notes.txt', 'text/plain'),
      file('big.jpg', 'image/jpeg', 51 * 1024 * 1024),
    ])
    expect(plan.accepted.map((entry) => entry.kind)).toEqual(['jpeg', 'png', 'heic'])
    expect(plan.rejected.map((entry) => entry.code)).toEqual(['unsupported_type', 'file_too_large'])
  })

  it('caps the session at 100 photos and rejects the overflow', () => {
    const files = Array.from({ length: 5 }, (_, index) => file(`p${index}.jpg`))
    const plan = planImport(MAX_PHOTOS_PER_SESSION - 3, files)
    expect(plan.accepted).toHaveLength(3)
    expect(plan.rejected).toHaveLength(2)
    expect(plan.rejected.every((entry) => entry.code === 'over_limit')).toBe(true)
  })

  it('accepts nothing when the session already has 100 photos', () => {
    const plan = planImport(MAX_PHOTOS_PER_SESSION, [file('a.jpg')])
    expect(plan.accepted).toHaveLength(0)
    expect(plan.rejected[0].code).toBe('over_limit')
  })
})
