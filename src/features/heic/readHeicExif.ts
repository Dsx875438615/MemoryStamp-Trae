/**
 * Minimal HEIF/HEIC metadata reader.
 *
 * exifr understands JPEG, PNG and raw TIFF, but not the HEIF container. HEIC
 * stores EXIF as a separate item inside the ISO-BMFF `meta` box. This module
 * locates that item (via `iinf` + `iloc`) and returns the TIFF block, which can
 * then be parsed by the same exifr options used for JPEG.
 *
 * Only metadata is read. The caller keeps the original File untouched.
 */

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
])

export function isHeicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false
  if (
    bytes[4] !== 0x66 || // f
    bytes[5] !== 0x74 || // t
    bytes[6] !== 0x79 || // y
    bytes[7] !== 0x70 // p
  ) {
    return false
  }
  const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11])
  return HEIC_BRANDS.has(brand)
}

function readU16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  )
}

function readU64(bytes: Uint8Array, offset: number): number {
  return readU32(bytes, offset) * 2 ** 32 + readU32(bytes, offset + 4)
}

function readVariable(bytes: Uint8Array, offset: number, size: number): number {
  if (size === 0) return 0
  if (size === 4) return readU32(bytes, offset)
  if (size === 8) return readU64(bytes, offset)
  let value = 0
  for (let i = 0; i < size; i++) value = value * 256 + bytes[offset + i]
  return value
}

function fourcc(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  )
}

interface Box {
  type: string
  start: number
  payloadStart: number
  end: number
}

function forEachBox(
  bytes: Uint8Array,
  start: number,
  end: number,
  visit: (box: Box) => void,
): void {
  let offset = start
  while (offset + 8 <= end) {
    let size = readU32(bytes, offset)
    const type = fourcc(bytes, offset + 4)
    let header = 8
    if (size === 1) {
      if (offset + 16 > end) return
      size = readU64(bytes, offset + 8)
      header = 16
    } else if (size === 0) {
      size = end - offset
    }
    if (size < header || offset + size > end) return
    visit({ type, start: offset, payloadStart: offset + header, end: offset + size })
    offset += size
  }
}

function findBox(bytes: Uint8Array, start: number, end: number, type: string): Box | null {
  let found: Box | null = null
  forEachBox(bytes, start, end, (box) => {
    if (!found && box.type === type) found = box
  })
  return found
}

interface ItemLocation {
  constructionMethod: number
  baseOffset: number
  extents: Array<{ offset: number; length: number }>
}

function parseItemTypes(bytes: Uint8Array, iinf: Box): Map<number, string> {
  const types = new Map<number, string>()
  let offset = iinf.payloadStart
  if (offset + 4 > iinf.end) return types
  const version = bytes[offset]
  offset += 4
  let count: number
  if (version === 0) {
    count = readU16(bytes, offset)
    offset += 2
  } else {
    count = readU32(bytes, offset)
    offset += 4
  }

  let seen = 0
  forEachBox(bytes, offset, iinf.end, (box) => {
    if (seen >= count) return
    if (box.type !== 'infe') return
    seen += 1
    const infeVersion = bytes[box.payloadStart]
    let cursor = box.payloadStart + 4
    let itemId: number
    if (infeVersion >= 3) {
      itemId = readU32(bytes, cursor)
      cursor += 4
      cursor += 2 // item_protection_index
    } else {
      itemId = readU16(bytes, cursor)
      cursor += 2
      cursor += 2 // item_protection_index
    }
    if (infeVersion >= 2) {
      const itemType = fourcc(bytes, cursor)
      if (itemType) types.set(itemId, itemType)
    }
  })
  return types
}

function parseItemLocations(bytes: Uint8Array, iloc: Box): Map<number, ItemLocation> {
  const locations = new Map<number, ItemLocation>()
  let offset = iloc.payloadStart
  if (offset + 6 > iloc.end) return locations
  const version = bytes[offset]
  offset += 4 // version + flags

  const sizes = bytes[offset]
  offset += 1
  const offsetSize = sizes >> 4
  const lengthSize = sizes & 0x0f
  const baseSizes = bytes[offset]
  offset += 1
  const baseOffsetSize = baseSizes >> 4
  const indexSize = version === 1 || version === 2 ? baseSizes & 0x0f : 0

  let itemCount: number
  if (version < 2) {
    itemCount = readU16(bytes, offset)
    offset += 2
  } else {
    itemCount = readU32(bytes, offset)
    offset += 4
  }

  for (let i = 0; i < itemCount && offset <= iloc.end; i++) {
    let itemId: number
    if (version < 2) {
      itemId = readU16(bytes, offset)
      offset += 2
    } else {
      itemId = readU32(bytes, offset)
      offset += 4
    }

    let constructionMethod = 0
    if (version === 1 || version === 2) {
      constructionMethod = readU16(bytes, offset) & 0x0f
      offset += 2
    }
    offset += 2 // data_reference_index

    const baseOffset = readVariable(bytes, offset, baseOffsetSize)
    offset += baseOffsetSize
    const extentCount = readU16(bytes, offset)
    offset += 2

    const extents: Array<{ offset: number; length: number }> = []
    for (let e = 0; e < extentCount; e++) {
      if (indexSize) offset += indexSize
      const extentOffset = readVariable(bytes, offset, offsetSize)
      offset += offsetSize
      const extentLength = readVariable(bytes, offset, lengthSize)
      offset += lengthSize
      extents.push({ offset: extentOffset, length: extentLength })
    }
    locations.set(itemId, { constructionMethod, baseOffset, extents })
  }
  return locations
}

function concatParts(parts: Uint8Array[]): Uint8Array | null {
  if (parts.length === 0) return null
  let total = 0
  for (const part of parts) total += part.length
  if (total === 0) return null
  const out = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    out.set(part, cursor)
    cursor += part.length
  }
  return out
}

function trimToTiff(payload: Uint8Array): Uint8Array | null {
  if (payload.length < 8) return null
  const declared = readU32(payload, 0)
  const declaredStart = 4 + declared
  if (declaredStart + 4 <= payload.length) {
    const magic = payload.subarray(declaredStart, declaredStart + 4)
    if (isTiffHeader(magic)) return payload.subarray(declaredStart)
  }
  for (let i = 0; i + 4 <= payload.length; i++) {
    if (isTiffHeader(payload.subarray(i, i + 4))) return payload.subarray(i)
  }
  return null
}

function isTiffHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  const little = bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00
  const big = bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a
  return little || big
}

/**
 * Fallback for unusual writers: look for a TIFF header close after an "Exif"
 * marker anywhere in the file. Only used when the box parser finds nothing.
 */
function scanForExif(bytes: Uint8Array): Uint8Array | null {
  const marker = [0x45, 0x78, 0x69, 0x66] // Exif
  for (let i = 0; i + 8 < bytes.length; i++) {
    if (
      bytes[i] === marker[0] &&
      bytes[i + 1] === marker[1] &&
      bytes[i + 2] === marker[2] &&
      bytes[i + 3] === marker[3]
    ) {
      for (let j = i + 4; j < Math.min(i + 40, bytes.length - 3); j++) {
        if (isTiffHeader(bytes.subarray(j, j + 4))) {
          return bytes.subarray(j)
        }
      }
    }
  }
  return null
}

/**
 * Return the TIFF block of the primary image's Exif item, or null when the
 * file has no readable Exif item.
 */
export function extractHeicExifTiff(bytes: Uint8Array): Uint8Array | null {
  if (!isHeicBytes(bytes)) return null

  const metaBox = findBox(bytes, 0, bytes.length, 'meta')
  if (!metaBox) return scanForExif(bytes)

  const childrenStart = metaBox.payloadStart + 4 // FullBox version + flags
  const iinf = findBox(bytes, childrenStart, metaBox.end, 'iinf')
  const iloc = findBox(bytes, childrenStart, metaBox.end, 'iloc')
  const idat = findBox(bytes, childrenStart, metaBox.end, 'idat')
  if (!iinf || !iloc) return scanForExif(bytes)

  const types = parseItemTypes(bytes, iinf)
  const locations = parseItemLocations(bytes, iloc)

  let exifItemId: number | undefined
  for (const [id, type] of types) {
    if (type === 'Exif') {
      exifItemId = id
      break
    }
  }
  if (exifItemId === undefined) return scanForExif(bytes)

  const location = locations.get(exifItemId)
  if (!location) return scanForExif(bytes)

  const parts: Uint8Array[] = []
  for (const extent of location.extents) {
    let start: number
    if (location.constructionMethod === 1 && idat) {
      start = (idat as Box).payloadStart + extent.offset
    } else if (location.constructionMethod === 0) {
      start = location.baseOffset + extent.offset
    } else {
      return scanForExif(bytes)
    }
    const end = start + extent.length
    if (start < 0 || end > bytes.length || end < start) continue
    parts.push(bytes.subarray(start, end))
  }

  const payload = concatParts(parts)
  if (!payload) return scanForExif(bytes)
  return trimToTiff(payload) ?? scanForExif(bytes)
}
