import type { StampSettings } from '@/features/stamp/content'

/**
 * Scene presets only choose which fields start visible (CR-004 §3.3).
 * They never touch dates, template, quality, nickname, note, birthday or a
 * confirmed location — switching a scene must not destroy user input.
 */
export type ScenePreset = 'date' | 'baby' | 'travel'

export const SCENE_PRESETS: ScenePreset[] = ['date', 'baby', 'travel']

export type PresetFields = Pick<
  StampSettings,
  'showDate' | 'showTime' | 'showLocation' | 'showBabyAge'
>

export const PRESET_FIELDS: Record<ScenePreset, PresetFields> = {
  date: { showDate: true, showTime: false, showLocation: false, showBabyAge: false },
  baby: { showDate: true, showTime: false, showLocation: false, showBabyAge: true },
  travel: { showDate: true, showTime: false, showLocation: true, showBabyAge: false },
}

export const DEFAULT_SCENE: ScenePreset = 'date'

/** Apply only the four visible-field switches; keep every other setting as-is. */
export function applyScenePreset<T extends StampSettings>(settings: T, preset: ScenePreset): T {
  return { ...settings, ...PRESET_FIELDS[preset] }
}

/** Which scene a settings object currently matches, or null when customised. */
export function matchScenePreset(settings: StampSettings): ScenePreset | null {
  for (const preset of SCENE_PRESETS) {
    const fields = PRESET_FIELDS[preset]
    if (
      settings.showDate === fields.showDate &&
      settings.showTime === fields.showTime &&
      settings.showLocation === fields.showLocation &&
      settings.showBabyAge === fields.showBabyAge
    ) {
      return preset
    }
  }
  return null
}
