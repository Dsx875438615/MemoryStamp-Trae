/** Canvas helpers shared by previews, thumbnails and exports. */

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/jpeg',
  quality = 0.92,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('The browser could not encode this image (it may be too large).'))
      },
      type,
      quality,
    )
  })
}

/** Release the backing store of a large canvas as soon as it is no longer used. */
export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0
  canvas.height = 0
}
