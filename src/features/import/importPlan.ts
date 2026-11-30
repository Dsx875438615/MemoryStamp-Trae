import {
  MAX_PHOTOS_PER_SESSION,
  checkFile,
  type FileKind,
  type FileRejectCode,
} from '@/utils/fileRules'

export interface FileLike {
  name: string
  type: string
  size: number
}

export interface AcceptedImport<T extends FileLike> {
  file: T
  kind: FileKind
}

export interface RejectedImport<T extends FileLike> {
  file: T
  code: FileRejectCode | 'over_limit'
  message: string
}

export interface ImportPlan<T extends FileLike> {
  accepted: Array<AcceptedImport<T>>
  rejected: Array<RejectedImport<T>>
}

/**
 * Validate a multi-file selection against the per-session cap. Valid files
 * beyond the cap are rejected without discarding earlier accepted files.
 */
export function planImport<T extends FileLike>(
  existingCount: number,
  files: readonly T[],
  limit = MAX_PHOTOS_PER_SESSION,
): ImportPlan<T> {
  const accepted: Array<AcceptedImport<T>> = []
  const rejected: Array<RejectedImport<T>> = []
  let remaining = Math.max(0, limit - existingCount)

  for (const file of files) {
    const check = checkFile(file)
    if (!check.ok) {
      rejected.push({ file, code: check.code, message: check.message })
      continue
    }
    if (remaining <= 0) {
      rejected.push({
        file,
        code: 'over_limit',
        message: `You can add up to ${limit} photos per session. This file was not added.`,
      })
      continue
    }
    remaining -= 1
    accepted.push({ file, kind: check.kind })
  }

  return { accepted, rejected }
}
