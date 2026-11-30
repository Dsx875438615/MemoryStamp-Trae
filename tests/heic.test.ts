import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import decode from 'heic-decode'
import { extractHeicExifTiff, isHeicBytes } from '@/features/heic/readHeicExif'
import { readHeicPhotoMetadata } from '@/features/exif/readMetadata'

const fixture = (name: string) =>
  new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures', name)))

describe('HEIC container', () => {
  it('recognises a real HEVC-coded HEIC file, not a renamed JPEG', () => {
    const bytes = fixture('sample-real.heic')
    expect(isHeicBytes(bytes)).toBe(true)
    expect(isHeicBytes(fixture('sample-date-gps-orientation6.jpg'))).toBe(false)
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
    expect(['heic', 'heix', 'mif1', 'msf1']).toContain(brand)
  })

  it('extracts the Exif item and returns a TIFF block', () => {
    const tiff = extractHeicExifTiff(fixture('sample-real-exif.heic'))
    expect(tiff).not.toBeNull()
    const bytes = tiff as Uint8Array
    const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
    expect(magic === 'MM\u0000*' || magic === 'II*\u0000').toBe(true)
  })

  it('decodes the real HEVC bitstream to pixels', async () => {
    const decoded = await decode({ buffer: fixture('sample-real.heic') })
    expect(decoded.width).toBe(1600)
    expect(decoded.height).toBe(1200)
    expect(decoded.data.length).toBe(1600 * 1200 * 4)
    expect(decoded.data[3]).toBe(255)
  })

  it('decodes the orientation-6 HEIC sample as upright pixels', async () => {
    // libheif applies the container's irot property, so the output is 1200x1600
    // and the renderer must not apply EXIF orientation a second time.
    const decoded = await decode({ buffer: fixture('sample-real-exif.heic') })
    expect(decoded.width).toBe(1200)
    expect(decoded.height).toBe(1600)
  })

  it('reads DateTimeOriginal, GPS and orientation from the HEIC Exif item', async () => {
    const metadata = await readHeicPhotoMetadata(fixture('sample-real-exif.heic'))
    expect(metadata.status).toBe('valid')
    expect(metadata.rawDateTimeOriginal).toBe('2024:06:15 14:30:00')
    expect(metadata.parsedDate).toBe('2024-06-15')
    expect(metadata.parsedTime).toBe('14:30:00')
    expect(metadata.gps?.latitude).toBeCloseTo(35.0116, 3)
    expect(metadata.gps?.longitude).toBeCloseTo(135.7811, 3)
  })

  it('reports missing metadata honestly for a HEIC without Exif', async () => {
    const metadata = await readHeicPhotoMetadata(fixture('sample-real.heic'))
    expect(metadata.status).toBe('missing')
    expect(metadata.parsedDate).toBeUndefined()
  })
})
