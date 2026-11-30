import { describe, expect, it } from 'vitest'
import { runQueue } from '@/features/batch/queue'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('runQueue', () => {
  it('processes every item and preserves input order', async () => {
    const progress: number[] = []
    const result = await runQueue(
      [30, 10, 20],
      async (ms, index) => {
        await wait(ms)
        return `item-${index}`
      },
      {
        concurrency: 3,
        onProgress: (value) => progress.push(value.completed),
      },
    )
    expect(result.results).toEqual(['item-0', 'item-1', 'item-2'])
    expect(result.failures).toHaveLength(0)
    expect(progress[progress.length - 1]).toBe(3)
  })

  it('keeps going when one item fails', async () => {
    const result = await runQueue(
      [1, 2, 3, 4],
      async (value) => {
        if (value === 2) throw new Error('boom')
        return value * 10
      },
      { concurrency: 2 },
    )
    expect(result.results[0]).toBe(10)
    expect(result.results[1]).toBeUndefined()
    expect(result.results[2]).toBe(30)
    expect(result.results[3]).toBe(40)
    expect(result.failures).toHaveLength(1)
    expect(result.failures[0].index).toBe(1)
    expect(result.failures[0].error.message).toBe('boom')
  })

  it('never runs more than the requested concurrency', async () => {
    let active = 0
    let peak = 0
    await runQueue(
      Array.from({ length: 8 }, (_, index) => index),
      async () => {
        active += 1
        peak = Math.max(peak, active)
        await wait(5)
        active -= 1
      },
      { concurrency: 2 },
    )
    expect(peak).toBeLessThanOrEqual(2)
  })

  it('stops starting new work when aborted', async () => {
    const controller = new AbortController()
    const started: number[] = []
    const result = await runQueue(
      [0, 1, 2, 3, 4],
      async (value) => {
        started.push(value)
        if (value === 1) controller.abort()
        await wait(10)
        return value
      },
      { concurrency: 2, signal: controller.signal },
    )
    expect(result.aborted).toBe(true)
    expect(started.length).toBeLessThan(5)
  })
})
