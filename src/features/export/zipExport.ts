import { zipSync } from 'fflate'

export const ZIP_MIME = 'application/zip'

/** Group the single-photo ZIP by capture month when a date is available. */
export function buildZipFileName(date?: string): string {
  const match = date?.match(/^(\d{4})-(\d{2})/)
  if (match) return `memorystamp-${match[1]}-${match[2]}.zip`
  return 'memorystamp-export.zip'
}

/** Main-thread fallback, also used by unit tests. */
export function zipJpegFallback(jpeg: Uint8Array, fileName: string): Uint8Array {
  return zipSync({ [fileName]: jpeg }, { level: 6 })
}

function zipInWorker(jpeg: ArrayBuffer, fileName: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    let worker: Worker
    try {
      // Vite rewrites this URL with the configured base path, so the worker
      // also loads correctly under /<repo>/ on GitHub Pages.
      worker = new Worker(new URL('../../workers/zipWorker.ts', import.meta.url), { type: 'module' })
    } catch (error) {
      reject(error)
      return
    }

    const timer = window.setTimeout(() => {
      worker.terminate()
      reject(new Error('ZIP worker timed out.'))
    }, 30000)

    worker.onmessage = (event: MessageEvent<{ zip: ArrayBuffer }>) => {
      window.clearTimeout(timer)
      worker.terminate()
      resolve(new Uint8Array(event.data.zip))
    }
    worker.onerror = (event) => {
      window.clearTimeout(timer)
      worker.terminate()
      reject(new Error(event.message || 'ZIP worker failed.'))
    }

    worker.postMessage({ jpeg, name: fileName }, [jpeg])
  })
}

/**
 * Create a single-photo ZIP in a Worker (off the main thread for large JPEGs),
 * with a main-thread fallback if workers are unavailable.
 */
export async function createPhotoZip(jpegBlob: Blob, fileName: string): Promise<Blob> {
  const original = new Uint8Array(await jpegBlob.arrayBuffer())
  const transferable = original.slice().buffer as ArrayBuffer

  try {
    const bytes = await zipInWorker(transferable, fileName)
    return new Blob([bytes], { type: ZIP_MIME })
  } catch (error) {
    console.warn('ZIP worker unavailable; using main-thread fallback.', error)
    return new Blob([zipJpegFallback(original, fileName)], { type: ZIP_MIME })
  }
}
