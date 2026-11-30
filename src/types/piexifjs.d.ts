declare module 'piexifjs' {
  interface IfdTags {
    [tag: number]: unknown
  }

  interface ExifDicts {
    '0th'?: IfdTags
    Exif?: IfdTags
    GPS?: IfdTags
    Interop?: IfdTags
    '1st'?: IfdTags
    thumbnail?: string | null
  }

  interface Piexif {
    dump(exifDict: ExifDicts): string
    insert(exifBytes: string, jpeg: string): string
    remove(jpeg: string): string
    load(jpeg: string): ExifDicts
    ImageIFD: Record<string, number>
    ExifIFD: Record<string, number>
    GPSIFD: Record<string, number>
    version: string
  }

  const piexif: Piexif
  export default piexif
}
