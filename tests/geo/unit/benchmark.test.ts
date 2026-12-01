import { cpus, totalmem } from 'node:os'
import { performance } from 'node:perf_hooks'
import { mkdir, writeFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { GeoResolver } from '../../../src/features/geo/resolve'
import { loadRealDataset } from './real-helpers'
import { loadReferenceLocations } from './reference-helpers'

function p95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.ceil(sorted.length * 0.95) - 1]
}
function mib(bytes: number): number {
  return bytes / 1024 / 1024
}
function collectGarbage() {
  if (typeof globalThis.gc === 'function') globalThis.gc()
}
describe('G050 real full-database desktop core benchmarks', () => {
  it('measures 20 initialization/batch rounds, non-cached queries, memory and five reuse rounds', async () => {
    const references = await loadReferenceLocations()
    const coordinates = references.map(({ lat, lon }) => ({ lat, lon }))
    expect(coordinates.length).toBeGreaterThanOrEqual(100)
    const reports: any[] = []
    for (const name of ['cities5000', 'cities1000']) {
      collectGarbage()
      const baseline = process.memoryUsage()
      const real = await loadRealDataset(name)
      const resolver = new GeoResolver(real.dataset)
      collectGarbage()
      await new Promise((resolve) => setImmediate(resolve))
      collectGarbage()
      const loaded = process.memoryUsage()
      const queryTimes: number[] = []
      const batchTimes: number[] = []
      let sampledPeakRss = loaded.rss
      for (let round = 0; round < 20; round += 1) {
        const batchStart = performance.now()
        for (let index = 0; index < 100; index += 1) {
          const coordinate = coordinates[(round * 37 + index) % coordinates.length]
          const queryStart = performance.now()
          resolver.resolve(coordinate.lat, coordinate.lon, false)
          queryTimes.push(performance.now() - queryStart)
        }
        batchTimes.push(performance.now() - batchStart)
        sampledPeakRss = Math.max(sampledPeakRss, process.memoryUsage().rss)
      }
      const initializationTimes: number[] = []
      for (let round = 0; round < 20; round += 1) {
        const start = performance.now()
        const loadedAgain = await loadRealDataset(name)
        const indexed = new GeoResolver(loadedAgain.dataset)
        initializationTimes.push(performance.now() - start)
        expect(indexed.dataset.places.length).toBe(real.dataset.places.length)
      }
      const reuseRounds = []
      for (let round = 0; round < 5; round += 1) {
        resolver.clearCache()
        for (let index = 0; index < 100; index += 1) {
          const coordinate = coordinates[index]
          resolver.resolve(coordinate.lat, coordinate.lon)
        }
        const first = resolver.resolve(coordinates[0].lat, coordinates[0].lon)
        expect(resolver.resolve(coordinates[0].lat, coordinates[0].lon)).toBe(first)
        reuseRounds.push({ round: round + 1, cacheSize: resolver.cacheSize })
        expect(resolver.cacheSize).toBe(100)
        resolver.clearCache()
        expect(resolver.cacheSize).toBe(0)
      }
      const queryP95 = p95(queryTimes)
      const batchP95 = p95(batchTimes)
      const initP95 = p95(initializationTimes)
      const incrementalRssMiB = mib(sampledPeakRss - baseline.rss)
      const retainedHeapMiB = mib(loaded.heapUsed - baseline.heapUsed)
      const staticBudgetPassed = real.rawBytes <= 20 * 1024 * 1024 && real.gzipBytes <= 5 * 1024 * 1024
      // Retained heap after forced GC is the comparable "incremental memory" figure; peak RSS
      // includes V8 heap reservation and stays in the report as a diagnostic only.
      const desktopCorePassed = staticBudgetPassed && initP95 <= 500 && queryP95 <= 10 && batchP95 <= 1000 && retainedHeapMiB <= 60
      reports.push({
        dataset: name,
        datasetVersion: real.dataset.version,
        rows: real.dataset.places.length,
        rawBytes: real.rawBytes,
        gzipBytes: real.gzipBytes,
        coldP95: null,
        initP95,
        queryP95,
        batchP95,
        peakMemory: incrementalRssMiB,
        retainedHeapMiB,
        memoryGate: 'retained heap after forced GC; peak RSS is diagnostic',
        initRounds: initializationTimes,
        batchRoundsMs: batchTimes,
        querySamples: queryTimes.length,
        reuseRounds,
        staticBudgetPassed,
        desktopCorePassed,
        measurementScope: 'Node desktop surrogate: warm filesystem reads, SHA-verified fixed artifacts, decode and index; no network, browser Worker or UI. Memory is sampled RSS delta, not a browser peak measurement.',
      })
      console.log(JSON.stringify(reports.at(-1)))
    }
    const output = {
      generatedAtUtc: new Date().toISOString(),
      environment: { node: process.version, platform: process.platform, arch: process.arch, cpu: cpus()[0]?.model ?? 'unknown', totalMemoryBytes: totalmem() },
      reports,
    }
    await mkdir('docs/test-results', { recursive: true })
    await writeFile('docs/test-results/geo-benchmark-node.json', `${JSON.stringify(output, null, 2)}\n`)
    expect(reports.some((report) => report.desktopCorePassed), 'At least one real database must meet desktop core budgets; browser/mobile gates remain separate').toBe(true)
  }, 240000)
})
