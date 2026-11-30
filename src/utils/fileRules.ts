/**
 * Import rules (spec §6.1, §11). These checks are metadata-only. Actual
 * decodability is verified by the browser decode step, because a valid
 * extension does not prove valid content.
 */

export const MAX_FILE_BYTES = 50 * 1024 * 1024
export const MAX_PHOTOS_PER_SESSION = 100

export type FileKind = 'jpeg' | 'png' | 'heic'

export type FileRejectCode =
  | 'unsupported_type'
  | 'file_too_large'
  | 'empty_file'
  | 'mime_mismatch'

export type FileCheck = { ok: true; kind: FileKind } | { ok: false; code: FileRejectCode; message: string }

interface FileLike {
  name: string
  type: string
  size: number
}

const JPEG_EXT = /\.(jpe?g)$/i
const PNG_EXT = /\.png$/i
const HEIC_EXT = /\.(heic|heif)$/i

function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.')
  return idx === -1 ? '' : name.slice(idx).toLowerCase()
}

export function checkFile(file: FileLike): FileCheck {
  const ext = extensionOf(file.name)
  const mime = (file.type || '').toLowerCase()
  const isJpegExt = JPEG_EXT.test(ext)
  const isPngExt = PNG_EXT.test(ext)
  const isHeicExt = HEIC_EXT.test(ext)
  const isJpegMime = mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/pjpeg'
  const isPngMime = mime === 'image/png'
  const isHeicMime =
    mime === 'image/heic' ||
    mime === 'image/heif' ||
    mime === 'image/heic-sequence' ||
    mime === 'image/heif-sequence'

  if (file.size <= 0) {
    return { ok: false, code: 'empty_file', message: 'This file is empty (0 bytes).' }
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      code: 'file_too_large',
      message: `This file is larger than the 50 MB limit (${(file.size / 1024 / 1024).toFixed(1)} MB).`,
    }
  }

  const extKind: FileKind | null = isJpegExt ? 'jpeg' : isPngExt ? 'png' : isHeicExt ? 'heic' : null
  const mimeKind: FileKind | null = isJpegMime ? 'jpeg' : isPngMime ? 'png' : isHeicMime ? 'heic' : null

  if (extKind && mimeKind && extKind !== mimeKind) {
    return {
      ok: false,
      code: 'mime_mismatch',
      message: `The file extension (${ext}) does not match the type reported by the browser (${mime}).`,
    }
  }

  const kind = extKind ?? mimeKind
  if (!kind) {
    return {
      ok: false,
      code: 'unsupported_type',
      message: 'This file type is not supported. Choose JPEG, PNG, HEIC, or HEIF photos.',
    }
  }

  return { ok: true, kind }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/** `holiday.jpg` -> `holiday_memorystamp.jpg` */
export function buildExportFileName(originalFileName: string): string {
  const base = originalFileName.replace(/\.[^.]+$/, '').replace(/[/\\]/g, '-')
  const safe = base.trim() || 'photo'
  return `${safe}_memorystamp.jpg`
}
