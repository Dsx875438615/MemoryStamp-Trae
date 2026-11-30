import exifr from 'exifr'
import piexif from 'piexifjs'
import { buildExportExifDump, isValidExifDateTimeString } from '@/features/exif/exifWrite'
import { RAW_EXIF_OPTIONS } from '@/features/exif/readMetadata'
import { normalizeOrientation } from '@/features/render/orientation'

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

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('The browser could not encode this canvas as JPEG (it may be too large).'))
      },
      'image/jpeg',
      quality,
    )
  })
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
  if (comma === -1) throw new Error('Invalid data URL from the EXIF writer.')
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
  expectation: Pick<ExportExpectation, 'dateMode' | 'expectedExifDateTime'>,
): Promise<ExportResult> {
  const jpegBlob = await canvasToBlob(canvas, quality)
  const includeDateTime = expectation.dateMode === 'full'
  const payload = buildExportExifDump({
    includeDateTime,
    exifDateTime:
      includeDateTime && expectation.expectedExifDateTime && isValidExifDateTimeString(expectation.expectedExifDateTime)
        ? expectation.expectedExifDateTime
        : null,
  })

  if (!payload.bytes) {
    return {
      blob: jpegBlob,
      exifWritten: false,
      exifNotes: payload.notes,
      warning: 'No EXIF block was produced; the JPEG itself contains no location metadata.',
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
      }. The exported JPEG contains no GPS or personal metadata.`,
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
): Promise<VerificationReport> {
  const checks: VerificationCheck[] = []

  let bitmap: ImageBitmap | undefined
  try {
    bitmap = await createImageBitmap(blob)
    const dimsOk = bitmap.width === expectation.width && bitmap.height === expectation.height
    checks.push({
      id: 'dimensions',
      label: 'Exported JPEG opens and keeps the expected pixel size',
      status: dimsOk ? 'pass' : 'fail',
      detail: `Expected ${expectation.width}×${expectation.height}, decoded ${bitmap.width}×${bitmap.height}.`,
    })
  } catch (error) {
    checks.push({
      id: 'dimensions',
      label: 'Exported JPEG opens and keeps the expected pixel size',
      status: 'fail',
      detail: `The exported file could not be decoded: ${error instanceof Error ? error.message : String(error)}`,
    })
  } finally {
    bitmap?.close()
  }

  let parsed: Record<string, unknown> | undefined
  try {
    parsed = (await exifr.parse(blob, RAW_EXIF_OPTIONS)) as Record<string, unknown> | undefined
  } catch (error) {
    checks.push({
      id: 'exif-read',
      label: 'Exported EXIF can be re-parsed',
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
      label: 'Shooting date/time is written and re-read exactly',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? `DateTimeOriginal = "${rawDateTime}" (local wall-clock preserved).`
        : `Expected "${expected}", found ${rawDateTime ? `"${rawDateTime}"` : 'no DateTimeOriginal'}.`,
    })
  } else {
    const ok = rawDateTime === undefined
    checks.push({
      id: 'datetime',
      label:
        expectation.dateMode === 'date-only'
          ? 'No invented shooting time for a date-only photo'
          : 'No shooting date is fabricated',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? 'DateTimeOriginal is intentionally absent from the export.'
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
        ? 'Orientation is 1 (normal) or absent, so viewers will not rotate the image again.'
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
        : `Unexpected GPS tags: ${gpsKeys.join(', ')}.`,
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
    label: 'Original camera and owner metadata is not copied',
    status: sensitiveKeys.length === 0 ? 'pass' : 'fail',
    detail:
      sensitiveKeys.length === 0
        ? 'The export contains no camera model, serial number, owner or maker-note tags.'
        : `Unexpected copied tags: ${sensitiveKeys.join(', ')}.`,
  })

  checks.push({
    id: 'offset',
    label: 'OffsetTimeOriginal handling is documented',
    status: 'skip',
    detail: expectation.sourceHadOffset
      ? `Source offset was "${expectation.sourceHadOffset}". piexifjs 1.0.6 cannot write this tag; the local wall-clock value was preserved without timezone conversion.`
      : 'The source photo had no OffsetTimeOriginal value.',
  })

  return {
    checks,
    passed: checks.every((check) => check.status !== 'fail'),
  }
}
