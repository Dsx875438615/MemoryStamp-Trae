import type { PhotoMetadata } from '@/features/exif/readMetadata'

export interface LoadedPhoto {
  file: File
  fileName: string
  mimeType: string
  size: number
  bitmap: ImageBitmap
  /** Raw decoded pixels, before EXIF orientation is applied. */
  decodedWidth: number
  decodedHeight: number
  orientation: number
  metadata: PhotoMetadata
}
