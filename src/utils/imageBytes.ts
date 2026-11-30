/**
 * Browser JPEG/PNG decoders apply the EXIF orientation themselves in some
 * engines — Chrome ignores `createImageBitmap(..., {imageOrientation:'none'})`
 * for Blob sources (measured in this project, see docs/FEASIBILITY.md).
 *
 * To apply the EXIF transform exactly once, we decode a copy with the
 * orientation metadata removed. The original File is never modified.
 */

export function stripJpegExif(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes

  const parts: Uint8Array[] = [bytes.subarray(0, 2)]
  let offset = 2
  let changed = false

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      // Malformed stream: keep the rest untouched.
      parts.push(bytes.subarray(offset))
      offset = bytes.length
      break
    }

    const marker = bytes[offset + 1]

    if (marker === 0xff) {
      // Fill byte; skip it.
      offset += 1
      continue
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(bytes.subarray(offset, offset + 2))
      offset += 2
      continue
    }
    if (marker === 0xda) {
      // Start of scan: the remainder is entropy-coded data plus EOI.
      parts.push(bytes.subarray(offset))
      offset = bytes.length
      break
    }

    if (offset + 3 >= bytes.length) {
      parts.push(bytes.subarray(offset))
      offset = bytes.length
      break
    }

    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    if (length < 2) {
      parts.push(bytes.subarray(offset))
      offset = bytes.length
      break
    }
    const end = offset + 2 + length
    if (end > bytes.length) {
      parts.push(bytes.subarray(offset))
      offset = bytes.length
      break
    }

    const isExif =
      marker === 0xe1 &&
      length >= 8 &&
      bytes[offset + 4] === 0x45 && // E
      bytes[offset + 5] === 0x78 && // x
      bytes[offset + 6] === 0x69 && // i
      bytes[offset + 7] === 0x66 && // f
      bytes[offset + 8] === 0x00 &&
      bytes[offset + 9] === 0x00

    if (isExif) {
      changed = true
    } else {
      parts.push(bytes.subarray(offset, end))
    }
    offset = end
  }

  if (!changed) return bytes

  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    out.set(part, cursor)
    cursor += part.length
  }
  return out
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]

function readUint32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  )
}

/** Remove PNG eXIf chunks so the browser cannot auto-rotate the image. */
export function stripPngExif(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 8 || PNG_SIGNATURE.some((value, index) => bytes[index] !== value)) return bytes

  const parts: Uint8Array[] = [bytes.subarray(0, 8)]
  let offset = 8
  let changed = false

  while (offset + 12 <= bytes.length) {
    const length = readUint32(bytes, offset)
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    const end = offset + 12 + length
    if (end > bytes.length) break
    if (type === 'eXIf') {
      changed = true
    } else {
      parts.push(bytes.subarray(offset, end))
    }
    offset = end
  }

  if (offset < bytes.length) parts.push(bytes.subarray(offset))
  if (!changed) return bytes

  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    out.set(part, cursor)
    cursor += part.length
  }
  return out
}
