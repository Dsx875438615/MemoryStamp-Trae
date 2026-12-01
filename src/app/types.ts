import type { PhotoMetadata } from '@/features/exif/readMetadata'
import type { HeicDecoderKind } from '@/features/heic/decodeHeic'
import type { PhotoLocation } from '@/features/geo/types'

export type PhotoKind = 'jpeg' | 'png' | 'heic'

export interface PhotoRecord {
  id: string
  file: File
  fileName: string
  mimeType: string
  size: number
  kind: PhotoKind
  /** Upright pixel width after EXIF orientation. */
  width: number
  height: number
  /** Raw decoded pixels before orientation. */
  rawWidth: number
  rawHeight: number
  /** EXIF orientation as stored in the source file (metadata only for HEIC). */
  orientation: number
  /** Orientation to apply during rendering; HEIC pixels arrive upright. */
  renderOrientation: number
  metadata: PhotoMetadata
  thumbnailUrl: string
  editedDate: string
  editedTime: string
  /** Single source of truth for the place shown on this photo. */
  location: PhotoLocation
  selectedForExport: boolean
  decoder?: HeicDecoderKind
}

export interface ImportFailure {
  fileName: string
  message: string
}

export interface ImportState {
  active: boolean
  total: number
  done: number
  currentFile: string
  failures: ImportFailure[]
}

export type ExportStatus = 'idle' | 'running' | 'done' | 'canceled'

export interface ExportFailure {
  fileName: string
  message: string
}

export interface ZipPart {
  name: string
  url: string
  count: number
  bytes: number
}

export interface ExportState {
  status: ExportStatus
  total: number
  completed: number
  succeeded: number
  failed: number
  currentFile: string
  parts: ZipPart[]
  failures: ExportFailure[]
}
