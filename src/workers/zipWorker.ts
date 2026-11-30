import { zipSync } from 'fflate'

interface ZipRequest {
  jpeg: ArrayBuffer
  name: string
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ZipRequest>) => void) | null
  postMessage: (message: unknown, transfer?: Transferable[]) => void
}

scope.onmessage = (event) => {
  const { jpeg, name } = event.data
  const zipped = zipSync({ [name]: new Uint8Array(jpeg) }, { level: 6 })
  const buffer = zipped.buffer as ArrayBuffer
  scope.postMessage({ zip: buffer }, [buffer])
}

export {}
