export declare const CONTEXT_FILES: readonly string[]
export declare function redactionFindings(text: string): string[]
export declare function createContextExport(options?: {
  root?: string
  outDir?: string
  now?: Date
  fileName?: string
  info?: { branch: string; head: string; dirty: boolean; dirtyCount: number; gitError?: boolean }
}): { zipPath: string; manifestPath: string; manifest: string; included: number; missing: string[] }
