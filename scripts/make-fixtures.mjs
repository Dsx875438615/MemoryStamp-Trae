/**
 * Generates non-private test fixtures. Run: node scripts/make-fixtures.mjs
 * Base pixels come from ImageMagick; EXIF is injected with piexifjs.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import piexif from 'piexifjs'

const root = process.cwd()
const dir = path.join(root, 'tests/fixtures')
const basePath = path.join(dir, 'base.jpg')
fs.mkdirSync(dir, { recursive: true })

if (!fs.existsSync(basePath)) {
  // Requires ImageMagick (`convert`) only when regenerating fixtures.
  execFileSync('convert', [
    '-size',
    '1600x1200',
    'gradient:#cfe3f3-#f7e8c8',
    '-gravity',
    'center',
    '-pointsize',
    '170',
    '-fill',
    '#2f4858',
    '-annotate',
    '0',
    'SAMPLE',
    basePath,
  ])
}

const base = fs.readFileSync(basePath)
const baseBinary = base.toString('latin1')

// piexifjs 1.0.6 has no built-in definition for Exif 2.3 OffsetTimeOriginal.
const OFFSET_TIME_ORIGINAL_TAG = 0x9011
piexif.TAGS.Exif[OFFSET_TIME_ORIGINAL_TAG] = { name: 'OffsetTimeOriginal', type: 'Ascii' }

function writeWithExif(name, exifDict) {
  const bytes = piexif.insert(piexif.dump(exifDict), baseBinary)
  fs.writeFileSync(path.join(dir, name), Buffer.from(bytes, 'latin1'))
  console.log('wrote', name)
}

writeWithExif('sample-date-gps-orientation6.jpg', {
  '0th': {
    [piexif.ImageIFD.Orientation]: 6,
    [piexif.ImageIFD.Make]: 'SampleCam',
    [piexif.ImageIFD.Model]: 'SC-1000',
  },
  Exif: {
    [piexif.ExifIFD.DateTimeOriginal]: '2024:06:15 14:30:00',
    [OFFSET_TIME_ORIGINAL_TAG]: '+08:00',
    [piexif.ExifIFD.BodySerialNumber]: 'SAMPLE-SERIAL-001',
  },
  GPS: {
    [piexif.GPSIFD.GPSLatitudeRef]: 'N',
    [piexif.GPSIFD.GPSLatitude]: [[35, 1], [0, 1], [41760, 1000]],
    [piexif.GPSIFD.GPSLongitudeRef]: 'E',
    [piexif.GPSIFD.GPSLongitude]: [[135, 1], [46, 1], [5184, 100]],
  },
})

writeWithExif('sample-date-only.jpg', {
  '0th': { [piexif.ImageIFD.Orientation]: 1 },
  Exif: { [piexif.ExifIFD.DateTimeOriginal]: '2024-06-15' },
  GPS: {},
})

// No EXIF at all (strip any inherited segments).
const noExif = piexif.remove(baseBinary)
fs.writeFileSync(path.join(dir, 'sample-no-exif.jpg'), Buffer.from(noExif, 'latin1'))
console.log('wrote sample-no-exif.jpg')

fs.writeFileSync(path.join(dir, 'sample-corrupt.jpg'), 'this is not a jpeg')
console.log('wrote sample-corrupt.jpg')

fs.rmSync(basePath, { force: true })
