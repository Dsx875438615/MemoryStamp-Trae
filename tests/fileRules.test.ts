import { describe, expect, it } from 'vitest'
import {
  MAX_FILE_BYTES,
  buildExportFileName,
  checkFile,
  formatBytes,
} from '@/utils/fileRules'

const base = { name: 'photo.jpg', type: 'image/jpeg', size: 1024 }

describe('import rules', () => {
  it('accepts JPEG and PNG, including uppercase extensions', () => {
    expect(checkFile(base)).toEqual({ ok: true, kind: 'jpeg' })
    expect(checkFile({ name: 'scan.PNG', type: 'image/png', size: 10 })).toEqual({ ok: true, kind: 'png' })
    expect(checkFile({ name: 'a.jpeg', type: 'image/jpeg', size: 10 }).ok).toBe(true)
  })

  it('rejects files over the 50 MB limit but accepts exactly 50 MB', () => {
    const tooBig = checkFile({ ...base, size: MAX_FILE_BYTES + 1 })
    expect(tooBig.ok).toBe(false)
    if (!tooBig.ok) expect(tooBig.code).toBe('file_too_large')
    expect(checkFile({ ...base, size: MAX_FILE_BYTES }).ok).toBe(true)
  })

  it('rejects empty files', () => {
    const result = checkFile({ ...base, size: 0 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('empty_file')
  })

  it('reports HEIC as deliberately deferred, not silently accepted', () => {
    const byExt = checkFile({ name: 'IMG_0001.HEIC', type: 'image/heic', size: 100 })
    expect(byExt.ok).toBe(false)
    if (!byExt.ok) {
      expect(byExt.code).toBe('heic_deferred')
      expect(byExt.message).toContain('Phase 2')
    }
  })

  it('rejects unsupported types', () => {
    const result = checkFile({ name: 'notes.txt', type: 'text/plain', size: 10 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('unsupported_type')
  })

  it('rejects extension/MIME conflicts', () => {
    const result = checkFile({ name: 'photo.jpg', type: 'image/png', size: 10 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('mime_mismatch')
  })

  it('accepts a valid extension with an empty MIME type', () => {
    expect(checkFile({ name: 'photo.jpg', type: '', size: 10 }).ok).toBe(true)
  })

  it('builds a non-destructive export filename', () => {
    expect(buildExportFileName('holiday.jpg')).toBe('holiday_memorystamp.jpg')
    expect(buildExportFileName('family.2024.png')).toBe('family.2024_memorystamp.jpg')
    expect(buildExportFileName('.jpg')).toBe('photo_memorystamp.jpg')
  })

  it('formats sizes for display', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.00 MB')
  })
})
