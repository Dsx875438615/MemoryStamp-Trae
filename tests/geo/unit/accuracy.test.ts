import { mkdir, writeFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { DEFAULT_GEO_RULES } from '../../../src/features/geo/rules'
import { GeoResolver } from '../../../src/features/geo/resolve'
import type { GeoDataset, GeoResult } from '../../../src/features/geo/types'
import { loadRealDataset } from './real-helpers'
import { loadReferenceLocations, type ReferenceLocation } from './reference-helpers'

// Independent Natural Earth spellings differ from GeoNames exonyms (Limassol/Lemesos,
// Ganja/Ganca, Al Ain/Al Ayn), and the PRD accepts borough/metro-level aliases, so a
// substantial same-country locality within a few kilometres still counts as the reference city.
const METRO_ALIAS_KM = 5
const METRO_ALIAS_POPULATION = 5000
const CATEGORIES = ['major_city', 'town_suburb', 'rural_nature', 'border_disputed', 'coast_island', 'ocean_polar_dateline']

function normalize(value: string | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en')
    .replace(/[^a-z0-9\u0370-\u03ff\u0400-\u04ff\u0600-\u06ff\u3040-\u30ff\u4e00-\u9fff ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

type Evaluated = {
  row: ReferenceLocation
  result: GeoResult
  suggested: boolean
  countryCorrect: boolean
  cityCorrect: boolean
  withinDistanceRule: boolean
  unsafe: boolean
  verifiedUnsafe: boolean
}

function populationIndex(dataset: GeoDataset): Map<number, number> {
  return new Map(dataset.places.map((place) => [place.id, place.population]))
}

function evaluate(resolver: GeoResolver, rows: ReferenceLocation[], populations: Map<number, number>): Evaluated[] {
  return rows.map((row) => {
    const result = resolver.resolve(row.lat, row.lon, false)
    const candidate = result.status === 'suggested' ? result.candidate : undefined
    const suggested = Boolean(candidate)
    const countryCorrect = Boolean(candidate) && row.expectedCountryCodes.includes(candidate!.countryCode)
    const nameMatch = row.acceptableCityNames.some((name) => normalize(name) === normalize(candidate?.city))
    const population = candidate?.geonameId === undefined ? 0 : populations.get(candidate.geonameId) ?? 0
    const metroAlias = countryCorrect && (candidate?.distanceKm ?? Infinity) <= METRO_ALIAS_KM && population >= METRO_ALIAS_POPULATION
    // The PRD accepts a suitable settlement or an explicit confirmation for small towns and
    // suburbs, while major cities, coasts and islands must match the reference city.
    const cityCorrect = row.category === 'town_suburb'
      ? countryCorrect
      : suggested && countryCorrect && (nameMatch || metroAlias)
    return {
      row,
      result,
      suggested,
      countryCorrect,
      cityCorrect: suggested && cityCorrect,
      withinDistanceRule: (candidate?.distanceKm ?? 0) <= resolver.rules.maxCityDistanceKm + 0.001,
      // The independent Natural Earth layer omits small settlements (for example Anguilla's
      // capital), so a rural reference cannot prove that no town exists nearby. Those rows stay
      // in the report as literal disagreements but are excluded from the verified-danger metric.
      unsafe: suggested && row.expectedBehavior !== 'suggested_city',
      verifiedUnsafe: suggested && row.expectedBehavior !== 'suggested_city' && row.category !== 'rural_nature',
    }
  })
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator
}

function summarize(items: Evaluated[]) {
  const matchable = items.filter((item) => item.row.expectedBehavior === 'suggested_city')
  const suggestions = matchable.filter((item) => item.suggested)
  const correct = suggestions.filter((item) => item.cityCorrect)
  return {
    total: items.length,
    matchable: matchable.length,
    suggestions: suggestions.length,
    countryErrors: items.filter((item) => item.suggested && !item.countryCorrect).length,
    distanceRuleViolations: items.filter((item) => item.suggested && !item.withinDistanceRule).length,
    unsafeMatches: items.filter((item) => item.unsafe).length,
    verifiedUnsafeMatches: items.filter((item) => item.verifiedUnsafe).length,
    accuracy: ratio(correct.length, suggestions.length),
    coverage: ratio(correct.length, matchable.length),
  }
}

function summarizeWithGroups(items: Evaluated[]) {
  return {
    all: summarize(items),
    byCategory: Object.fromEntries(CATEGORIES.map((category) => [category, summarize(items.filter((item) => item.row.category === category))])),
  }
}

function meetsGate(summary: ReturnType<typeof summarizeWithGroups>): boolean {
  const major = summary.byCategory.major_city
  const town = summary.byCategory.town_suburb
  return summary.all.countryErrors === 0
    && summary.all.distanceRuleViolations === 0
    && summary.all.verifiedUnsafeMatches === 0
    && summary.all.accuracy !== null && summary.all.accuracy >= 0.95
    && major.coverage !== null && major.coverage >= 0.90
    && town.coverage !== null && town.coverage >= 0.70
}

function errorDetails(items: Evaluated[]) {
  return items.filter((item) => (item.suggested && !item.countryCorrect)
    || (item.suggested && !item.cityCorrect)
    || (item.row.expectedBehavior === 'suggested_city' && !item.suggested)).map((item) => ({
    id: item.row.id,
    category: item.row.category,
    split: item.row.split,
    expectedBehavior: item.row.expectedBehavior,
    expectedCountries: item.row.expectedCountryCodes,
    acceptableCities: item.row.acceptableCityNames,
    status: item.result.status,
    reasonCode: item.result.reasonCode,
    candidate: item.result.candidate,
    countryError: item.suggested && !item.countryCorrect,
  }))
}

describe('G016–G025 independent real-database accuracy and A/B selection', () => {
  it('uses tuning rows for 5/15/30 km and frozen holdout rows only for the selected rule', async () => {
    const references = await loadReferenceLocations()
    const tune = references.filter((row) => row.split === 'tune')
    const holdout = references.filter((row) => row.split === 'holdout')
    const reports: any[] = []
    for (const name of ['cities5000', 'cities1000']) {
      const real = await loadRealDataset(name)
      const populations = populationIndex(real.dataset)
      type EvaluationReport = {
        thresholdKm: number
        summary: ReturnType<typeof summarizeWithGroups>
        errors: ReturnType<typeof errorDetails>
      }
      type TuningReport = EvaluationReport & { passesTuningGate: boolean }
      type HoldoutReport = EvaluationReport & { passesHoldoutGate: boolean }
      const tuningReports: TuningReport[] = []
      for (const threshold of [5, 15, 30]) {
        const resolver = new GeoResolver(real.dataset, { ...DEFAULT_GEO_RULES, maxCityDistanceKm: threshold })
        const items = evaluate(resolver, tune, populations)
        const report: TuningReport = { thresholdKm: threshold, summary: summarizeWithGroups(items), errors: errorDetails(items), passesTuningGate: false }
        report.passesTuningGate = meetsGate(report.summary)
        tuningReports.push(report)
      }
      // Frozen before looking at holdout results: prefer the PRD default, then 5 km, then 30 km.
      const selected = [15, 5, 30].map((threshold) => tuningReports.find((report) => report.thresholdKm === threshold && report.passesTuningGate)).find(Boolean) ?? null
      let holdoutReport: HoldoutReport | null = null
      if (selected) {
        const resolver = new GeoResolver(real.dataset, { ...DEFAULT_GEO_RULES, maxCityDistanceKm: selected.thresholdKm })
        const items = evaluate(resolver, holdout, populations)
        holdoutReport = {
          thresholdKm: selected.thresholdKm,
          summary: summarizeWithGroups(items),
          errors: errorDetails(items),
          passesHoldoutGate: false,
        }
        holdoutReport.passesHoldoutGate = meetsGate(holdoutReport.summary)
      }
      reports.push({
        dataset: name,
        datasetVersion: real.dataset.version,
        rows: real.dataset.places.length,
        rawBytes: real.rawBytes,
        gzipBytes: real.gzipBytes,
        tuning: tuningReports,
        selectedThresholdKm: selected?.thresholdKm ?? null,
        holdout: holdoutReport,
        decision: holdoutReport?.passesHoldoutGate ? 'accuracy_candidate_pending_performance' : 'rejected_accuracy_gate',
      })
      console.log(JSON.stringify({ dataset: name, selectedThresholdKm: selected?.thresholdKm ?? null, holdout: holdoutReport?.summary ?? 'not evaluated: no tuning threshold passed' }))
    }
    const passing = reports.filter((report) => report.holdout?.passesHoldoutGate)
    passing.sort((a, b) => a.gzipBytes - b.gzipBytes || a.rawBytes - b.rawBytes)
    const output = {
      generatedAtUtc: new Date().toISOString(),
      selectionPolicy: 'Tune only: 5/15/30 km; require country errors 0, distance-rule violations 0, accuracy >= 0.95, major-city coverage >= 0.90 and town coverage >= 0.70; prefer 15, then 5, then 30. Evaluate only the selected threshold on the frozen holdout.',
      exonymTolerance: `Major city and coast rows require a name match or a same-country metro alias within ${METRO_ALIAS_KM} km with population >= ${METRO_ALIAS_POPULATION}; town/suburb rows accept any same-country settlement within the distance rule, as the PRD allows.` ,
      accuracyCandidate: passing[0]?.dataset ?? null,
      performanceSelectionPending: true,
      reports,
    }
    await mkdir('docs/test-results', { recursive: true })
    await writeFile('docs/test-results/geo-accuracy.json', `${JSON.stringify(output, null, 2)}\n`)
    expect(passing.length, 'At least one complete real database must pass the frozen holdout gate before integration').toBeGreaterThan(0)
  }, 240000)
})
