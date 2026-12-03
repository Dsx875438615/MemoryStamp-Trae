import { renderStampedPhoto } from '@/features/render/renderStamp'
import { canvasToBlob, releaseCanvas } from '@/utils/canvas'

/** Small upright JPEG thumbnail used in the filmstrip. */
export async function createThumbnailUrl(
  bitmap: ImageBitmap,
  orientation: number,
  maxWidth = 260,
): Promise<string> {
  const rendered = renderStampedPhoto({
    bitmap,
    orientation,
    groups: [],
    template: 'signature',
    color: '#FFFFFF',
    maxWidth,
  })
  try {
    const blob = await canvasToBlob(rendered.canvas, 'image/jpeg', 0.72)
    return URL.createObjectURL(blob)
  } finally {
    releaseCanvas(rendered.canvas)
  }
}
