import exifr from 'exifr'
import { parseExifDate } from '@/utils/exifDate'
import { normalizeOrientation } from '@/features/render/orientation'
import { extractHeicExifTiff } from '@/features/heic/readHeicExif'

export type MetadataStatus = 'valid' | 'missing' | 'invalid' | 'parse_error'

export interface GpsPoint {
  latitude: number
  longitude: number
}

export interface PhotoMetadata {
  status: MetadataStatus
  rawDateTimeOriginal?: string
  parsedDate?: string
  parsedTime?: string
  hasTime: boolean
  rawOffsetTimeOriginal?: string
  gps?: GpsPoint
  orientation: number
  exifPixelWidth?: number
  exifPixelHeight?: number
  cameraMake?: string
  cameraModel?: string
  error?: string
}

/**
 * Read raw EXIF from the original File. `reviveValues: false` is essential:
 * with the default exifr settings DateTimeOriginal becomes a JS Date, which
 * silently shifts the camera's local wall-clock time by the device offset.
 */
export const RAW_EXIF_OPTIONS = {
  tiff: true,
  exif: true,
  gps: true,
  reviveValues: false,
  translateValues: false,
  silentErrors: true,
} as const

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim().length > 0) return value
  return undefined
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value)
  }
  return undefined
}

function validGps(lat: unknown, lon: unknown): GpsPoint | undefined {
  const latitude = asNumber(lat)
  const longitude = asNumber(lon)
  if (latitude === undefined || longitude === undefined) return undefined
  if (latitude < -90 || latitude > 90) return undefined
  if (longitude < -180 || longitude > 180) return undefined
  return { latitude, longitude }
}

export function metadataFromParsed(parsed: Record<string, unknown> | undefined | null): PhotoMetadata {
  const base: PhotoMetadata = { status: 'missing', orientation: 1, hasTime: false }
  if (!parsed || Object.keys(parsed).length === 0) return base

  const orientation = normalizeOrientation(parsed.Orientation)
  const cameraMake = asString(parsed.Make)
  const cameraModel = asString(parsed.Model)
  const exifPixelWidth = asNumber(parsed.ExifImageWidth ?? parsed.PixelXDimension)
  const exifPixelHeight = asNumber(parsed.ExifImageHeight ?? parsed.PixelYDimension)
  const gps = validGps(parsed.latitude, parsed.longitude)
  const rawOffsetTimeOriginal = asString(parsed.OffsetTimeOriginal)
  const rawDateTimeOriginal = asString(parsed.DateTimeOriginal)

  const shared = {
    orientation,
    cameraMake,
    cameraModel,
    exifPixelWidth,
    exifPixelHeight,
    gps,
    rawOffsetTimeOriginal,
  }

  if (!rawDateTimeOriginal) {
    return { ...base, ...shared, status: 'missing' }
  }

  const parsedDate = parseExifDate(rawDateTimeOriginal)
  if (!parsedDate.ok || !parsedDate.date) {
    return {
      ...base,
      ...shared,
      status: 'invalid',
      rawDateTimeOriginal,
      error: parsedDate.reason,
    }
  }

  return {
    ...shared,
    status: 'valid',
    rawDateTimeOriginal,
    parsedDate: parsedDate.date,
    parsedTime: parsedDate.time,
    hasTime: parsedDate.hasTime,
  }
}

export async function readPhotoMetadata(file: File): Promise<PhotoMetadata> {
  try {
    const parsed = (await exifr.parse(file, RAW_EXIF_OPTIONS)) as Record<string, unknown> | undefined
    return metadataFromParsed(parsed)
  } catch (error) {
    return {
      status: 'parse_error',
      orientation: 1,
      hasTime: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * exifr cannot walk the HEIF container itself, so the Exif item is extracted
 * first and parsed as a raw TIFF block with the same options.
 */
export async function readHeicPhotoMetadata(bytes: Uint8Array): Promise<PhotoMetadata> {
  try {
    const tiff = extractHeicExifTiff(bytes)
    if (!tiff) return { status: 'missing', orientation: 1, hasTime: false }
    const parsed = (await exifr.parse(tiff, RAW_EXIF_OPTIONS)) as
      | Record<string, unknown>
      | undefined
    return metadataFromParsed(parsed)
  } catch (error) {
    return {
      status: 'parse_error',
      orientation: 1,
      hasTime: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}
