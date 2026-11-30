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

export interface ZipEntryInput {
  name: string
  bytes: Uint8Array
}

/** Main-thread group ZIP fallback, also used by unit tests. */
export function zipFilesFallback(files: readonly ZipEntryInput[]): Uint8Array {
  const entries: Record<string, Uint8Array> = {}
  for (const file of files) entries[file.name] = file.bytes
  return zipSync(entries, { level: 6 })
}

type ZipRequest =
  | { jpeg: ArrayBuffer; name: string }
  | { files: Array<{ name: string; data: ArrayBuffer }> }

async function zipInWorker(request: ZipRequest): Promise<Uint8Array> {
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
      reject(new Error('Creating the ZIP archive timed out.'))
    }, 120000)

    worker.onmessage = (event: MessageEvent<{ zip: ArrayBuffer }>) => {
      window.clearTimeout(timer)
      worker.terminate()
      resolve(new Uint8Array(event.data.zip))
    }
    worker.onerror = (event) => {
      window.clearTimeout(timer)
      worker.terminate()
      reject(new Error(event.message || 'The ZIP worker failed.'))
    }

    if ('files' in request) {
      worker.postMessage(request, request.files.map((file) => file.data))
    } else {
      worker.postMessage(request, [request.jpeg])
    }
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
    const bytes = await zipInWorker({ jpeg: transferable, name: fileName })
    return new Blob([bytes], { type: ZIP_MIME })
  } catch (error) {
    console.warn('ZIP worker unavailable; using main-thread fallback.', error)
    return new Blob([zipJpegFallback(original, fileName)], { type: ZIP_MIME })
  }
}

/**
 * ZIP one group of already-encoded JPEGs (at most 25) in a Worker. The blobs
 * are read and released here so a 100-photo batch never keeps four groups of
 * decoded RGBA data in memory.
 */
export async function createGroupZip(
  files: ReadonlyArray<{ name: string; blob: Blob }>,
): Promise<Blob> {
  const read: ZipEntryInput[] = await Promise.all(
    files.map(async (file) => ({
      name: file.name,
      bytes: new Uint8Array(await file.blob.arrayBuffer()),
    })),
  )

  try {
    const bytes = await zipInWorker({
      files: read.map((entry) => ({
        name: entry.name,
        data: entry.bytes.slice().buffer as ArrayBuffer,
      })),
    })
    return new Blob([bytes], { type: ZIP_MIME })
  } catch (error) {
    console.warn('ZIP worker unavailable; using main-thread fallback.', error)
    return new Blob([zipFilesFallback(read)], { type: ZIP_MIME })
  }
}
