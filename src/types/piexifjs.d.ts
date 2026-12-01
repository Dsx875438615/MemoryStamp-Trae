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
    /** Mutable tag dictionary; piexifjs 1.0.6 lacks Exif 0x9011 by default. */
    TAGS: Record<string, Record<number, { name: string; type: string }>>
    version: string
  }

  const piexif: Piexif
  export default piexif
}
