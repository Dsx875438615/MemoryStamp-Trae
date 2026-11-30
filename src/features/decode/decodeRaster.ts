import { stripJpegExif, stripPngExif } from '@/utils/imageBytes'

export type RasterKind = 'jpeg' | 'png'

/**
 * Decode a JPEG/PNG with EXIF orientation stripped first.
 *
 * Chromium applies the EXIF orientation while decoding a Blob and ignores
 * `imageOrientation: 'none'`. Removing the metadata from an in-memory copy
 * guarantees the orientation matrix is applied exactly once by the renderer.
 */
export async function decodeRasterFile(file: File, kind: RasterKind): Promise<ImageBitmap> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const cleaned = kind === 'jpeg' ? stripJpegExif(bytes) : stripPngExif(bytes)
  const blob = new Blob([cleaned], { type: kind === 'jpeg' ? 'image/jpeg' : 'image/png' })

  try {
    return await createImageBitmap(blob, { imageOrientation: 'none' })
  } catch (firstError) {
    try {
      // The metadata-free copy has no orientation to auto-apply, so this
      // fallback is safe even on browsers that reject the options object.
      return await createImageBitmap(blob)
    } catch {
      throw firstError
    }
  }
}
