/**
 * EXIF orientation math, isolated from the DOM so it can be unit tested.
 *
 * The matrix maps source image coordinates to the correctly oriented output.
 * Orientation values 5–8 swap width and height.
 */

export interface OrientationTransform {
  orientation: number
  swapAxes: boolean
  outputWidth: number
  outputHeight: number
  /** Canvas transform [a, b, c, d, e, f] for the source image. */
  matrix: [number, number, number, number, number, number]
}

export function normalizeOrientation(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(n) || n < 1 || n > 8) return 1
  return n
}

export function getOrientationTransform(
  orientationInput: number,
  srcWidth: number,
  srcHeight: number,
): OrientationTransform {
  const orientation = normalizeOrientation(orientationInput)
  const w = srcWidth
  const h = srcHeight
  const swapAxes = orientation >= 5 && orientation <= 8

  let matrix: OrientationTransform['matrix']
  switch (orientation) {
    case 2:
      matrix = [-1, 0, 0, 1, w, 0]
      break
    case 3:
      matrix = [-1, 0, 0, -1, w, h]
      break
    case 4:
      matrix = [1, 0, 0, -1, 0, h]
      break
    case 5:
      matrix = [0, 1, 1, 0, 0, 0]
      break
    case 6:
      matrix = [0, 1, -1, 0, h, 0]
      break
    case 7:
      matrix = [0, -1, -1, 0, h, w]
      break
    case 8:
      matrix = [0, -1, 1, 0, 0, w]
      break
    default:
      matrix = [1, 0, 0, 1, 0, 0]
  }

  return {
    orientation,
    swapAxes,
    outputWidth: swapAxes ? srcHeight : srcWidth,
    outputHeight: swapAxes ? srcWidth : srcHeight,
    matrix,
  }
}

export function orientationLabel(orientation: number): string {
  switch (normalizeOrientation(orientation)) {
    case 2:
      return 'Mirrored horizontally (2)'
    case 3:
      return 'Rotated 180° (3)'
    case 4:
      return 'Mirrored vertically (4)'
    case 5:
      return 'Transposed (5)'
    case 6:
      return 'Rotated 90° clockwise (6)'
    case 7:
      return 'Flipped across (7)'
    case 8:
      return 'Rotated 90° counter-clockwise (8)'
    default:
      return 'Normal (1)'
  }
}
