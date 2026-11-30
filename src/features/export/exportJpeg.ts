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
  if (comma === -1) throw new Error('EXIF 写入器返回了无效的 data URL。')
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
      warning: '没有生成 EXIF 块；JPEG 本身不含位置元数据。',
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
      warning: `无法在本地写入 EXIF：${
        error instanceof Error ? error.message : String(error)
      }。导出的 JPEG 不含 GPS 或个人元数据。`,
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
      label: '导出的 JPEG 可以打开，且像素尺寸符合预期',
      status: dimsOk ? 'pass' : 'fail',
      detail: `预期 ${expectation.width}×${expectation.height}，实际解码 ${bitmap.width}×${bitmap.height}。`,
    })
  } catch (error) {
    checks.push({
      id: 'dimensions',
      label: '导出的 JPEG 可以打开，且像素尺寸符合预期',
      status: 'fail',
      detail: `导出的文件无法解码：${error instanceof Error ? error.message : String(error)}`,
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
      label: '导出的 EXIF 可以重新解析',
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
      label: '拍摄日期/时间写入后可被原样读回',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? `DateTimeOriginal = "${rawDateTime}"（本地墙上时间保持不变）。`
        : `预期 "${expected}"，实际 ${rawDateTime ? `"${rawDateTime}"` : '没有 DateTimeOriginal'}。`,
    })
  } else {
    const ok = rawDateTime === undefined
    checks.push({
      id: 'datetime',
      label:
        expectation.dateMode === 'date-only'
          ? '仅日期照片不编造拍摄时间'
          : '不编造拍摄日期',
      status: ok ? 'pass' : 'fail',
      detail: ok
        ? '导出文件中有意不包含 DateTimeOriginal。'
        : `发现意外的 DateTimeOriginal："${rawDateTime}"。`,
    })
  }

  const orientation = parsed?.Orientation === undefined ? 1 : normalizeOrientation(parsed.Orientation)
  checks.push({
    id: 'orientation',
    label: '方向与已旋转的像素一致',
    status: orientation === 1 ? 'pass' : 'fail',
    detail:
      orientation === 1
        ? '方向为 1（正常）或不存在，查看器不会再次旋转图片。'
        : `方向为 ${orientation}；导出的图片可能被旋转两次。`,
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
    label: '导出的 JPEG 不含 GPS 元数据',
    status: gpsKeys.length === 0 ? 'pass' : 'fail',
    detail:
      gpsKeys.length === 0
        ? '导出文件中未发现 GPS 标签。'
        : `发现意外的 GPS 标签：${gpsKeys.join(', ')}。`,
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
    label: '原始相机与所有者元数据未被复制',
    status: sensitiveKeys.length === 0 ? 'pass' : 'fail',
    detail:
      sensitiveKeys.length === 0
        ? '导出文件不含相机型号、序列号、所有者或 MakerNote 标签。'
        : `发现意外复制的标签：${sensitiveKeys.join(', ')}。`,
  })

  checks.push({
    id: 'offset',
    label: '已说明 OffsetTimeOriginal 的处理方式',
    status: 'skip',
    detail: expectation.sourceHadOffset
      ? `源文件的偏移量为 "${expectation.sourceHadOffset}"。piexifjs 1.0.6 无法写入该标签；本地墙上时间已保留，未做时区转换。`
      : '源照片没有 OffsetTimeOriginal 值。',
  })

  return {
    checks,
    passed: checks.every((check) => check.status !== 'fail'),
  }
}
