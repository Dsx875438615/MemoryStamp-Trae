import exifr from 'exifr'
import piexif from 'piexifjs'
import {
  buildExportExifDump,
  isValidExifDateTimeString,
  isValidOffsetTimeOriginal,
} from '@/features/exif/exifWrite'
import { RAW_EXIF_OPTIONS } from '@/features/exif/readMetadata'
import { normalizeOrientation } from '@/features/render/orientation'
import { canvasToBlob } from '@/utils/canvas'

export type DateWriteMode = 'full' | 'date-only' | 'none'

export interface ExportExpectation {
  width: number
  height: number
  dateMode: DateWriteMode
  /** Full wire-format value when dateMode === 'full'. */
  expectedExifDateTime?: string | null
  sourceHadOffset?: string
}

export interface ExportResult {
  blob: Blob
  exifWritten: boolean
  exifNotes: string[]
  warning?: string
}

export type CheckStatus = 'pass' | 'fail' | 'skip'

export interface VerificationOptions {
  /**
   * False for large batches: the pixel size is already known from the canvas,
   * and decoding every exported JPEG again would double the memory cost. The
   * end-to-end tests decode the downloaded ZIP contents instead.
   */
  checkDimensions?: boolean
}

export interface VerificationCheck {
  id: string
  label: string
  status: CheckStatus
  detail: string
}

export interface VerificationReport {
  checks: VerificationCheck[]
  passed: boolean
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not read the encoded JPEG locally.'))
    }
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the encoded JPEG locally.'))
    reader.readAsDataURL(blob)
  })
}

function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  if (comma === -1) throw new Error('The EXIF writer returned an invalid data URL.')
  const header = dataUrl.slice(0, comma)
  const base64 = dataUrl.slice(comma + 1)
  const mime = header.match(/^data:([^;]+)/)?.[1] ?? 'image/jpeg'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/**
 * Re-encode the canvas as JPEG, then insert a *fresh, minimal* EXIF block.
 * If EXIF insertion fails, the JPEG is still returned (it is already
 * metadata-free), and the failure is surfaced for verification.
 */
export async function exportStampedJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
  expectation: Pick<ExportExpectation, 'dateMode' | 'expectedExifDateTime' | 'sourceHadOffset'>,
): Promise<ExportResult> {
  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality)
  const includeDateTime = expectation.dateMode === 'full'
  const payload = buildExportExifDump({
    includeDateTime,
    exifDateTime:
      includeDateTime && expectation.expectedExifDateTime && isValidExifDateTimeString(expectation.expectedExifDateTime)
        ? expectation.expectedExifDateTime
        : null,
    offsetTimeOriginal: expectation.sourceHadOffset,
  })

  if (!payload.bytes) {
    return {
      blob: jpegBlob,
      exifWritten: false,
      exifNotes: payload.notes,
      warning: 'No EXIF block was written; the JPEG itself contains no location metadata.',
    }
  }

  try {
    const dataUrl = await blobToDataUrl(jpegBlob)
    const withExif = piexif.insert(payload.bytes, dataUrl)
    return {
      blob: dataUrlToBlob(withExif),
      exifWritten: true,
      exifNotes: payload.notes,
    }
  } catch (error) {
    return {
      blob: jpegBlob,
      exifWritten: false,
      exifNotes: payload.notes,
      warning: `EXIF could not be written locally: ${
        error instanceof Error ? error.message : String(error)
      }. The exported JPEG still contains no GPS or personal metadata.`,
    }
  }
}

function hasAnyKey(parsed: Record<string, unknown> | undefined, keys: string[]): string[] {
  if (!parsed) return []
  return keys.filter((key) => parsed[key] !== undefined && parsed[key] !== null)
}

/**
 * Re-read the exported JPEG and verify the security-relevant properties.
 * This validates the actual file bytes, not the intention of the writer.
 */
export async function verifyExportedJpeg(
  blob: Blob,
  expectation: ExportExpectation,
  options: VerificationOptions = {},
): Promise<VerificationReport> {
  const checks: VerificationCheck[] = []

  if (options.checkDimensions === false) {
    checks.push({
      id: 'dimensions',
      label: 'Exported JPEG size comes from the canvas',
      status: 'skip',
      detail:
        'Batch export skips a second decode to save memory; the downloaded ZIP is decoded file by file in the automated tests.',
    })
  } else {
    let bitmap: ImageBitmap | undefined
    try {
      bitmap = await createImageBitmap(blob)
      const dimsOk = bitmap.width === expectation.width && bitmap.height === expectation.height
      checks.push({
        id: 'dimensions',
        label: 'Exported JPEG opens and has the expected pixel size',
        status: dimsOk ? 'pass' : 'fail',
        detail: `Expected ${expectation.width}×${expectation.height}; decoded ${bitmap.width}×${bitmap.height}.`,
      })
    } catch (error) {
      checks.push({
        id: 'dimensions',
        label: 'Exported JPEG opens and has the expected pixel size',
        status: 'fail',
        detail: `The exported file could not be decoded: ${error instanceof Error ? error.message : String(error)}`,
      })
    } finally {
      bitmap?.close()
    }
  }

  let parsed: Record<string, unknown> | undefined
  try {
    parsed = (await exifr.parse(blob, RAW_EXIF_OPTIONS)) as Record<string, unknown> | undefined
  } catch (error) {
    checks.push({
      id: 'exif-read',
      label: 'Exported EXIF can be parsed again',
      status: 'fail',
      detail: error instanceof Error ? error.message : String(error),
    })
  }

  const rawDateTime = typeof parsed?.DateTimeOriginal === 'string' ? parsed.DateTimeOriginal : undefined

  if (expectation.dateMode === 'full') {
    const expected = expectation.expectedExifDateTime ?? ''
    const ok = Boolean(expected) && rawDateTime === expected
    checks.push({
      id: 'datetime',
      label: 'Capture date/time reads back exactly after writing',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? `DateTimeOriginal = "${rawDateTime}" (local wall time preserved).`
        : `Expected "${expected}"; found ${rawDateTime ? `"${rawDateTime}"` : 'no DateTimeOriginal'}.`,
    })
  } else {
    const ok = rawDateTime === undefined
    checks.push({
      id: 'datetime',
      label:
        expectation.dateMode === 'date-only'
          ? 'Date-only photo does not invent a capture time'
          : 'No capture date is invented',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? 'The exported file deliberately has no DateTimeOriginal.'
        : `Unexpected DateTimeOriginal found: "${rawDateTime}".`,
    })
  }

  const orientation = parsed?.Orientation === undefined ? 1 : normalizeOrientation(parsed.Orientation)
  checks.push({
    id: 'orientation',
    label: 'Orientation matches the already-rotated pixels',
    status: orientation === 1 ? 'pass' : 'fail',
    detail:
      orientation === 1
        ? 'Orientation is 1 (normal) or absent; viewers will not rotate the image again.'
        : `Orientation is ${orientation}; the exported image may be rotated twice.`,
  })

  const gpsKeys = hasAnyKey(parsed, [
    'latitude',
    'longitude',
    'GPSLatitude',
    'GPSLongitude',
    'GPSLatitudeRef',
    'GPSLongitudeRef',
    'GPSAltitude',
  ])
  checks.push({
    id: 'gps',
    label: 'Exported JPEG contains no GPS metadata',
    status: gpsKeys.length === 0 ? 'pass' : 'fail',
    detail:
      gpsKeys.length === 0
        ? 'No GPS tags were found in the exported file.'
        : `Unexpected GPS tags found: ${gpsKeys.join(', ')}.`,
  })

  const sensitiveKeys = hasAnyKey(parsed, [
    'Make',
    'Model',
    'SerialNumber',
    'BodySerialNumber',
    'LensSerialNumber',
    'CameraOwnerName',
    'OwnerName',
    'ImageUniqueID',
    'MakerNote',
  ])
  checks.push({
    id: 'sensitive',
    label: 'Original camera and owner metadata was not copied',
    status: sensitiveKeys.length === 0 ? 'pass' : 'fail',
    detail:
      sensitiveKeys.length === 0
        ? 'The export has no camera model, serial number, owner or MakerNote tags.'
        : `Unexpected tags were copied: ${sensitiveKeys.join(', ')}.`,
  })

  const rawOffset = typeof parsed?.OffsetTimeOriginal === 'string' ? parsed.OffsetTimeOriginal : undefined
  const sourceOffset = expectation.sourceHadOffset?.trim()
  const shouldPreserveOffset =
    expectation.dateMode === 'full' && isValidOffsetTimeOriginal(sourceOffset) ? sourceOffset : undefined
  const offsetOk = shouldPreserveOffset ? rawOffset === shouldPreserveOffset : rawOffset === undefined
  checks.push({
    id: 'offset',
    label: shouldPreserveOffset
      ? 'Source OffsetTimeOriginal is preserved without timezone conversion'
      : 'No timezone offset is invented',
    status: offsetOk ? 'pass' : 'fail',
    detail: shouldPreserveOffset
      ? `Expected "${shouldPreserveOffset}"; found ${rawOffset ? `"${rawOffset}"` : 'no OffsetTimeOriginal'}.`
      : rawOffset
        ? `Unexpected OffsetTimeOriginal found: "${rawOffset}".`
        : 'The exported file has no invented timezone offset.',
  })

  return {
    checks,
    passed: checks.every((check) => check.status !== 'fail'),
  }
}
