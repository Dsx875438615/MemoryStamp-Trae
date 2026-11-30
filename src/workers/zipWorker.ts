import { zipSync } from 'fflate'

interface SingleRequest {
  jpeg: ArrayBuffer
  name: string
}

interface GroupRequest {
  files: Array<{ name: string; data: ArrayBuffer }>
}

type ZipRequest = SingleRequest | GroupRequest

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ZipRequest>) => void) | null
  postMessage: (message: unknown, transfer?: Transferable[]) => void
}

scope.onmessage = (event) => {
  const request = event.data
  const entries: Record<string, Uint8Array> = {}

  if ('files' in request) {
    for (const file of request.files) {
      entries[file.name] = new Uint8Array(file.data)
    }
  } else {
    entries[request.name] = new Uint8Array(request.jpeg)
  }

  const zipped = zipSync(entries, { level: 6 })
  const buffer = zipped.buffer as ArrayBuffer
  scope.postMessage({ zip: buffer }, [buffer])
}

export {}
