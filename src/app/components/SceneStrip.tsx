import { useTranslation } from 'react-i18next'
import { SCENE_PRESETS, type ScenePreset } from '@/features/stamp/presets'

const ICONS: Record<ScenePreset, string> = {
  date: '◷',
  baby: '☺',
  travel: '⌖',
}

interface SceneStripProps {
  pendingPreset: ScenePreset
  onScene: (preset: ScenePreset) => void
  onTry: (preset: ScenePreset) => void
}

/**
 * Scene cards pick the fields that will be visible, then try one example in
 * the same workspace. They never import a real photo on their own.
 */
export default function SceneStrip({ pendingPreset, onScene, onTry }: SceneStripProps) {
  const { t } = useTranslation()

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="scene-heading">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{t('scene.eyebrow')}</p>
        <h2 id="scene-heading" className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
          {t('scene.title')}
        </h2>
        <p className="mt-3 text-base leading-relaxed text-muted">{t('scene.sub')}</p>
      </div>

      <div className="mt-9 grid gap-3 sm:grid-cols-3">
        {SCENE_PRESETS.map((preset) => {
          const active = pendingPreset === preset
          return (
            <div
              key={preset}
              className={`flex flex-col rounded-2xl border bg-white/80 p-4 text-left transition ${
                active ? 'border-accent ring-2 ring-accent/20' : 'border-line'
              }`}
              data-testid={`scene-card-${preset}`}
            >
              <span aria-hidden className="text-lg text-accent">
                {ICONS[preset]}
              </span>
              <h3 className="mt-2 text-base font-semibold text-ink">{t(`scene.${preset}`)}</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-muted">{t(`scene.${preset}Desc`)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn text-xs"
                  data-testid={`scene-select-${preset}`}
                  aria-pressed={active}
                  onClick={() => onScene(preset)}
                >
                  {active ? t('scene.selected') : t('scene.select')}
                </button>
                <button
                  type="button"
                  className="btn text-xs"
                  data-testid={`scene-try-${preset}`}
                  onClick={() => onTry(preset)}
                >
                  {t('scene.try')}
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">{t('scene.note')}</p>
    </section>
  )
}
