import type { ScenePreset } from '@/features/stamp/presets'

const BASE = import.meta.env.BASE_URL

/**
 * Public example photos that ship with the site. Their dates and places are
 * DEMONSTRATION values, shown to the user as sample data — never presented as
 * EXIF or GPS recognition results (CR-004 §3.1).
 */
export interface SampleSpec {
  id: string
  file: string
  name: string
  date: string
  time: string
  place: string
  scene: ScenePreset
}

export const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'baby',
    file: 'baby-morning.jpg',
    name: 'sample-baby-morning.jpg',
    date: '2024-06-15',
    time: '09:32',
    place: 'Home',
    scene: 'baby',
  },
  {
    id: 'travel',
    file: 'family-coast.jpg',
    name: 'sample-family-coast.jpg',
    date: '2024-04-27',
    time: '17:20',
    place: 'Big Sur, California',
    scene: 'travel',
  },
  {
    id: 'daily',
    file: 'family-picnic.jpg',
    name: 'sample-family-picnic.jpg',
    date: '2024-05-05',
    time: '12:05',
    place: 'Willow Park',
    scene: 'date',
  },
  {
    id: 'steps',
    file: 'toddler-steps.jpg',
    name: 'sample-toddler-steps.jpg',
    date: '2024-08-03',
    time: '10:15',
    place: 'First steps',
    scene: 'date',
  },
]

export interface LoadedSample {
  file: File
  spec: SampleSpec
}

export function pickSamples(count: number, preset: ScenePreset): SampleSpec[] {
  if (count <= 1) {
    return [SAMPLE_SPECS.find((sample) => sample.scene === preset) ?? SAMPLE_SPECS[0]]
  }
  const ordered = [
    SAMPLE_SPECS.find((sample) => sample.scene === preset),
    ...SAMPLE_SPECS.filter((sample) => sample.scene !== preset),
  ].filter((sample): sample is SampleSpec => Boolean(sample))
  const unique: SampleSpec[] = []
  for (const sample of ordered) {
    if (!unique.some((entry) => entry.id === sample.id)) unique.push(sample)
  }
  return unique.slice(0, Math.min(count, SAMPLE_SPECS.length))
}

export async function loadSamples(count: number, preset: ScenePreset): Promise<LoadedSample[]> {
  const specs = pickSamples(count, preset)
  return Promise.all(
    specs.map(async (spec) => {
      const response = await fetch(`${BASE}examples/${spec.file}`)
      if (!response.ok) throw new Error(`Example photo unavailable: ${spec.file}`)
      const blob = await response.blob()
      return { file: new File([blob], spec.name, { type: 'image/jpeg' }), spec }
    }),
  )
}
