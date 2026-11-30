declare module 'jpeg-js' {
  interface EncodedJpeg {
    data: Uint8Array
    width: number
    height: number
  }
  interface RawImage {
    data: Uint8Array
    width: number
    height: number
  }
  export function encode(image: { data: Uint8Array; width: number; height: number }, quality?: number): EncodedJpeg
  export function decode(data: Uint8Array, options?: { useTArray?: boolean }): RawImage
  const jpeg: { encode: typeof encode; decode: typeof decode }
  export default jpeg
}
