declare module 'heic-decode' {
  interface HeicDecodeResult {
    width: number
    height: number
    data: Uint8ClampedArray | Uint8Array
  }

  function decode(options: { buffer: Uint8Array }): Promise<HeicDecodeResult>

  export default decode
}
