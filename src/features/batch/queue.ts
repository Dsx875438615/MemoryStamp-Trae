/**
 * Small, dependency-free task queue with bounded concurrency. A failure in one
 * item never stops the rest of the batch (spec §10.1, §11).
 */

export interface QueueProgress {
  total: number
  completed: number
  succeeded: number
  failed: number
}

export interface QueueFailure<T> {
  item: T
  index: number
  error: Error
}

export interface QueueResult<R> {
  /** Index-aligned; undefined means that item failed. */
  results: Array<R | undefined>
  failures: Array<{ index: number; error: Error }>
  aborted: boolean
}

export interface QueueOptions {
  concurrency?: number
  signal?: AbortSignal
  onProgress?: (progress: QueueProgress) => void
}

export function defaultConcurrency(): number {
  if (typeof navigator === 'undefined') return 1
  const mobile =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(max-width: 767px), (pointer: coarse)').matches
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (mobile) return 1
  if (typeof memory === 'number' && memory > 0 && memory < 4) return 1
  return 2
}

export async function runQueue<T, R>(
  items: readonly T[],
  worker: (item: T, index: number) => Promise<R>,
  options: QueueOptions = {},
): Promise<QueueResult<R>> {
  const total = items.length
  const requested = Math.max(1, Math.floor(options.concurrency ?? 1))
  const concurrency = Math.min(requested, total || 1)
  const results: R[] = new Array(total)
  const failures: Array<{ index: number; error: Error }> = []
  let nextIndex = 0
  let completed = 0
  let succeeded = 0
  let failed = 0
  let aborted = false

  const report = () => {
    options.onProgress?.({ total, completed, succeeded, failed })
  }

  report()

  async function runOne(index: number): Promise<void> {
    try {
      results[index] = await worker(items[index], index)
      succeeded += 1
    } catch (error) {
      failed += 1
      failures.push({
        index,
        error: error instanceof Error ? error : new Error(String(error)),
      })
    } finally {
      completed += 1
      report()
    }
  }

  async function lane(): Promise<void> {
    while (true) {
      if (options.signal?.aborted) {
        aborted = true
        return
      }
      const index = nextIndex
      if (index >= total) return
      nextIndex += 1
      await runOne(index)
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => lane()))

  return {
    results,
    failures,
    aborted: aborted || Boolean(options.signal?.aborted),
  }
}
