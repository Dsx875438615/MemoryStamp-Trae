/**
 * Integration test for the metadata half of the single-photo loop.
 *
 * A real JPEG is generated in Node, EXIF is written with the same payload the
 * browser uses, then the resulting bytes are re-parsed with the same exifr
 * options the UI uses. This validates the actual file, not the writer call.
 */
import { describe, expect, it } from 'vitest'
import jpeg from 'jpeg-js'
import piexif from 'piexifjs'
import exifr from 'exifr'
import {
  buildExportExifDump,
  isValidExifDateTimeString,
  isValidOffsetTimeOriginal,
  OFFSET_TIME_ORIGINAL_TAG,
} from '@/features/exif/exifWrite'
import { RAW_EXIF_OPTIONS } from '@/features/exif/readMetadata'

function makeJpeg(width: number, height: number): Buffer {
  const data = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 180
    data[i * 4 + 1] = 60
    data[i * 4 + 2] = 50
    data[i * 4 + 3] = 255
  }
  return Buffer.from(jpeg.encode({ data, width, height }, 92).data)
}

function insertExif(jpegBytes: Buffer, exifBytes: string): Buffer {
  const inserted = piexif.insert(exifBytes, jpegBytes.toString('latin1'))
  return Buffer.from(inserted, 'latin1')
}

async function parseRaw(bytes: Buffer): Promise<Record<string, unknown> | undefined> {
  return (await exifr.parse(bytes, RAW_EXIF_OPTIONS)) as Record<string, unknown> | undefined
}

describe('JPEG export EXIF round trip', () => {
  it('preserves the true local capture time and removes GPS / camera metadata', async () => {
    // 1. Build a source photo that looks like a phone picture: GPS, serial-ish
    //    camera fields and orientation 6 (rotated pixels).
    const sourceBytes = makeJpeg(200, 150)
    const sourceExif = piexif.dump({
      '0th': {
        [piexif.ImageIFD.Orientation]: 6,
        [piexif.ImageIFD.Make]: 'Apple',
        [piexif.ImageIFD.Model]: 'iPhone 15 Pro',
      },
      Exif: {
        [piexif.ExifIFD.DateTimeOriginal]: '2024:06:15 14:30:00',
        [piexif.ExifIFD.BodySerialNumber]: 'SERIAL-123',
        [OFFSET_TIME_ORIGINAL_TAG]: '+08:00',
      },
      GPS: {
        [piexif.GPSIFD.GPSLatitudeRef]: 'N',
        [piexif.GPSIFD.GPSLatitude]: [[35, 1], [0, 1], [41760, 1000]],
        [piexif.GPSIFD.GPSLongitudeRef]: 'E',
        [piexif.GPSIFD.GPSLongitude]: [[135, 1], [46, 1], [5184, 100]],
      },
    })
    const source = insertExif(sourceBytes, sourceExif)

    const sourceParsed = await parseRaw(source)
    expect(sourceParsed?.DateTimeOriginal).toBe('2024:06:15 14:30:00')
    expect(sourceParsed?.OffsetTimeOriginal).toBe('+08:00')
    expect(sourceParsed?.latitude).toBeCloseTo(35.0116, 3)
    expect(sourceParsed?.Make).toBe('Apple')

    // 2. Simulate the canvas export: pixels are upright and swapped to 150×200,
    //    metadata is rebuilt from scratch by our whitelist.
    const exportedPixels = makeJpeg(150, 200)
    const payload = buildExportExifDump({
      includeDateTime: true,
      exifDateTime: '2024:06:15 14:30:00',
      offsetTimeOriginal:
        typeof sourceParsed?.OffsetTimeOriginal === 'string' ? sourceParsed.OffsetTimeOriginal : undefined,
    })
    expect(payload.dateTimeOriginalWritten).toBe(true)
    expect(payload.offsetTimeOriginalWritten).toBe(true)
    expect(payload.bytes).toBeTruthy()

    const exported = insertExif(exportedPixels, payload.bytes as string)

    // 3. Re-read the real exported bytes.
    const decoded = jpeg.decode(exported, { useTArray: true })
    expect(decoded.width).toBe(150)
    expect(decoded.height).toBe(200)

    const parsed = await parseRaw(exported)
    expect(parsed?.DateTimeOriginal).toBe('2024:06:15 14:30:00')
    expect(parsed?.OffsetTimeOriginal).toBe('+08:00')
    expect(parsed?.Orientation).toBe(1)
    expect(parsed?.latitude).toBeUndefined()
    expect(parsed?.longitude).toBeUndefined()
    expect(parsed?.GPSLatitude).toBeUndefined()
    expect(parsed?.Make).toBeUndefined()
    expect(parsed?.Model).toBeUndefined()
    expect(parsed?.BodySerialNumber).toBeUndefined()
  })

  it('does not invent a time for a date-only photo', async () => {
    const payload = buildExportExifDump({ includeDateTime: false })
    const exported = insertExif(makeJpeg(80, 60), payload.bytes as string)
    const parsed = await parseRaw(exported)

    expect(payload.dateTimeOriginalWritten).toBe(false)
    expect(parsed?.DateTimeOriginal).toBeUndefined()
    expect(parsed?.Orientation).toBe(1)
    expect(payload.notes.join(' ')).toContain('no capture time was invented')
  })

  it('does not write an offset when the source only has a date', async () => {
    const payload = buildExportExifDump({ includeDateTime: false, offsetTimeOriginal: '+08:00' })
    const parsed = await parseRaw(insertExif(makeJpeg(80, 60), payload.bytes as string))
    expect(payload.offsetTimeOriginalWritten).toBe(false)
    expect(parsed?.OffsetTimeOriginal).toBeUndefined()
  })

  it('refuses to write an invalid timezone offset', async () => {
    const payload = buildExportExifDump({
      includeDateTime: true,
      exifDateTime: '2024:06:15 14:30:00',
      offsetTimeOriginal: '+25:99',
    })
    expect(payload.offsetTimeOriginalWritten).toBe(false)
    expect(payload.notes.join(' ')).toContain('not valid EXIF form')
    const parsed = await parseRaw(insertExif(makeJpeg(80, 60), payload.bytes as string))
    expect(parsed?.OffsetTimeOriginal).toBeUndefined()
  })

  it('refuses to write an invalid date value', async () => {
    const payload = buildExportExifDump({
      includeDateTime: true,
      exifDateTime: '2023:02:29 10:00:00',
    })
    expect(payload.dateTimeOriginalWritten).toBe(false)
    expect(payload.notes.join(' ')).toContain('not in valid EXIF form')

    const exported = insertExif(makeJpeg(80, 60), payload.bytes as string)
    const parsed = await parseRaw(exported)
    expect(parsed?.DateTimeOriginal).toBeUndefined()
  })

  it('always normalizes orientation to 1', async () => {
    const payload = buildExportExifDump({ includeDateTime: false })
    const exported = insertExif(makeJpeg(20, 20), payload.bytes as string)
    const parsed = await parseRaw(exported)
    expect(parsed?.Orientation).toBe(1)
    expect(payload.orientationWritten).toBe(true)
  })

  it('validates EXIF datetime strings', () => {
    expect(isValidExifDateTimeString('2024:06:15 14:30:00')).toBe(true)
    expect(isValidExifDateTimeString('2024:02:30 14:30:00')).toBe(false)
    expect(isValidExifDateTimeString('2024:06:15 24:00:00')).toBe(false)
    expect(isValidExifDateTimeString('2024-06-15 14:30:00')).toBe(false)
  })

  it('validates EXIF OffsetTimeOriginal strings', () => {
    expect(isValidOffsetTimeOriginal('+08:00')).toBe(true)
    expect(isValidOffsetTimeOriginal('-05:30')).toBe(true)
    expect(isValidOffsetTimeOriginal('+15:00')).toBe(false)
    expect(isValidOffsetTimeOriginal('08:00')).toBe(false)
    expect(isValidOffsetTimeOriginal(undefined)).toBe(false)
  })
})
