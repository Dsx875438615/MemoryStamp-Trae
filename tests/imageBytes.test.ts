import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import jpeg from 'jpeg-js'
import piexif from 'piexifjs'
import exifr from 'exifr'
import { stripJpegExif, stripPngExif } from '@/utils/imageBytes'

function makeJpeg(width = 40, height = 30): Buffer {
  const data = Buffer.alloc(width * height * 4, 128)
  return Buffer.from(jpeg.encode({ data, width, height }, 90).data)
}

function withExif(bytes: Buffer): Buffer {
  const dump = piexif.dump({
    '0th': { [piexif.ImageIFD.Orientation]: 6 },
    Exif: { [piexif.ExifIFD.DateTimeOriginal]: '2024:06:15 14:30:00' },
    GPS: {
      [piexif.GPSIFD.GPSLatitudeRef]: 'N',
      [piexif.GPSIFD.GPSLatitude]: [[35, 1], [0, 1], [0, 1]],
      [piexif.GPSIFD.GPSLongitudeRef]: 'E',
      [piexif.GPSIFD.GPSLongitude]: [[135, 1], [0, 1], [0, 1]],
    },
  })
  return Buffer.from(piexif.insert(dump, bytes.toString('latin1')), 'latin1')
}

describe('stripJpegExif', () => {
  it('removes EXIF while keeping the JPEG decodable at the same size', async () => {
    const original = withExif(makeJpeg(40, 30))
    expect(await exifr.parse(original, { tiff: true })).toBeTruthy()

    const stripped = stripJpegExif(new Uint8Array(original))
    expect(stripped.length).toBeLessThan(original.length)
    expect(stripped[0]).toBe(0xff)
    expect(stripped[1]).toBe(0xd8)

    const parsed = await exifr.parse(Buffer.from(stripped), { tiff: true })
    expect(parsed?.Orientation).toBeUndefined()
    expect(parsed?.DateTimeOriginal).toBeUndefined()

    const decoded = jpeg.decode(Buffer.from(stripped), { useTArray: true })
    expect(decoded.width).toBe(40)
    expect(decoded.height).toBe(30)
  })

  it('returns the same bytes when there is no EXIF', () => {
    const plain = new Uint8Array(makeJpeg())
    const result = stripJpegExif(plain)
    expect(result).toBe(plain)
  })

  it('does not touch non-JPEG bytes', () => {
    const bytes = new Uint8Array([1, 2, 3, 4])
    expect(stripJpegExif(bytes)).toBe(bytes)
  })
})

describe('stripPngExif', () => {
  it('returns the same bytes for a PNG without eXIf', () => {
    const png = new Uint8Array(fs.readFileSync(path.resolve('tests/fixtures/sample-transparent.png')))
    const result = stripPngExif(png)
    expect(result).toBe(png)
    expect(Array.from(result.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  })

  it('removes an eXIf chunk and keeps other chunks', () => {
    const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
    const exifChunk = new Uint8Array([0, 0, 0, 4, 0x65, 0x58, 0x49, 0x66, 1, 2, 3, 4, 0, 0, 0, 0])
    const iendChunk = new Uint8Array([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82])
    const input = new Uint8Array(signature.length + exifChunk.length + iendChunk.length)
    input.set(signature, 0)
    input.set(exifChunk, signature.length)
    input.set(iendChunk, signature.length + exifChunk.length)

    const output = stripPngExif(input)
    expect(output.length).toBe(signature.length + iendChunk.length)
    expect(String.fromCharCode(...output.subarray(12, 16))).toBe('IEND')
  })

  it('does not touch non-PNG bytes', () => {
    const bytes = new Uint8Array([1, 2, 3, 4])
    expect(stripPngExif(bytes)).toBe(bytes)
  })
})
