import { isHeicBytes } from '@/features/heic/readHeicExif'

export type HeicDecoderKind = 'native' | 'wasm'

export interface DecodedPhoto {
  bitmap: ImageBitmap
  width: number
  height: number
  /** HEIC pixels are already upright, so callers must not re-apply EXIF orientation. */
  orientation: number
  decoder?: HeicDecoderKind
}

type HeicDecodeFn = (options: { buffer: Uint8Array }) => Promise<{
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}>

async function loadWasmDecoder(): Promise<HeicDecodeFn> {
  const module = await import('heic-decode')
  const candidate = module as unknown as { default?: HeicDecodeFn } & HeicDecodeFn
  const decode = typeof candidate.default === 'function' ? candidate.default : candidate
  if (typeof decode !== 'function') {
    throw new Error('The HEIC decoder could not be loaded.')
  }
  return decode
}

/**
 * Decode HEIC/HEIF in the browser.
 *
 * Native decoding is attempted first (Safari can decode HEIC directly). When
 * the browser cannot, the libheif-based WASM decoder is loaded lazily so the
 * main bundle stays small for JPEG/PNG users.
 */
export async function decodeHeicBytes(bytes: Uint8Array): Promise<DecodedPhoto> {
  if (!isHeicBytes(bytes)) {
    throw new Error('This file is not a valid HEIC/HEIF image.')
  }

  try {
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/heic' }))
    if (bitmap.width > 0 && bitmap.height > 0) {
      return {
        bitmap,
        width: bitmap.width,
        height: bitmap.height,
        orientation: 1,
        decoder: 'native',
      }
    }
    bitmap.close()
  } catch {
    // Fall through to the WASM decoder.
  }

  let decode: HeicDecodeFn
  try {
    decode = await loadWasmDecoder()
  } catch {
    throw new Error(
      'This browser could not load the HEIC decoder. Try again while online, or export the photo as JPEG before adding it.',
    )
  }

  let decoded: Awaited<ReturnType<HeicDecodeFn>>
  try {
    decoded = await decode({ buffer: bytes })
  } catch {
    throw new Error(
      'This HEIC photo could not be decoded. The file may be damaged or use an unsupported HEIC variant.',
    )
  }

  const canvas = document.createElement('canvas')
  canvas.width = decoded.width
  canvas.height = decoded.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser does not support Canvas 2D.')

  const pixels =
    decoded.data instanceof Uint8ClampedArray
      ? decoded.data
      : new Uint8ClampedArray(decoded.data)
  context.putImageData(new ImageData(pixels, decoded.width, decoded.height), 0, 0)

  const bitmap = await createImageBitmap(canvas)
  canvas.width = 0
  canvas.height = 0

  return {
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    orientation: 1,
    decoder: 'wasm',
  }
}
