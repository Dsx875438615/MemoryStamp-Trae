import { localToday } from '@/utils/exifDate'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { PhotoRecord } from '@/app/types'
import type { StampNotice, StampSettings } from '@/features/stamp/content'
import { DATE_FORMAT_LABELS, type DateFormatId, type OutputLang } from '@/features/date/displayDate'
import { TEMPLATE_LIST, pickTextColors, PALETTE_COLORS, RETRO_PALETTE_COLORS, isValidHexColor, type TemplateId, TEMPLATES } from '@/features/render/templates'
import { SCENE_PRESETS, type ScenePreset } from '@/features/stamp/presets'
import { getOrientationTransform, orientationLabel } from '@/features/render/orientation'
import { formatLocation } from '@/features/geo/location-format'
import { hideLocation, resetLocation, setManualLocation, useSuggestion } from '@/features/geo/photoLocation'
import type { GeoResult, GeoAvailability, PhotoLocation } from '@/features/geo/types'
import type { LocationFormat } from '@/features/geo/types'
import { formatBytes } from '@/utils/fileRules'

interface EditorPanelProps {
  photo: PhotoRecord
  effectiveDate?: string
  effectiveTime?: string
  settings: StampSettings
  notices: StampNotice[]
  geoAvailability: GeoAvailability
  onSettings: (patch: Partial<StampSettings>) => void
  onPhoto: (patch: Partial<Pick<PhotoRecord, 'editedDate' | 'editedTime'>>) => void
  onLocation: (next: PhotoLocation) => void
  resolvePosition: (lat: number, lon: number) => Promise<GeoResult>
  onDetect: () => void
  onResetDate: () => void
  onScene: (preset: ScenePreset) => void
  activeScene: ScenePreset | null
}

function Switch({
  checked,
  onChange,
  label,
  hint,
  testId,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  hint?: string
  testId?: string
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 py-2">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs leading-relaxed text-muted">{hint}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition ${
          checked ? 'bg-accent' : 'bg-[#d9d2c5]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
            checked ? 'left-[18px]' : 'left-0.5'
          }`}
        />
      </button>
    </label>
  )
}

function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
      {children}
    </label>
  )
}

function TranslatedNotice({ notice }: { notice: StampNotice }) {
  const { t } = useTranslation()
  // Extract optional raw date from invalid_date message so the translated version can interpolate it.
  let rawValue: string | undefined
  if (notice.code === 'invalid_date') {
    const match = notice.message.match(/"([^"]+)"/)
    rawValue = match?.[1]
  }
  const key = `notices.${notice.code}`
  // useT returns the key when the key is missing — we compare to decide fallback.
  const translated = t(key, { value: rawValue })
  const text = translated !== key ? translated : notice.message
  return (
    <p
      className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
        notice.level === 'warning'
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : 'border-line bg-paper text-muted'
      }`}
    >
      {text}
    </p>
  )
}

function openPicker(event: React.MouseEvent<HTMLInputElement>) {
  const input = event.currentTarget
  if (input.id === 'baby-birthday') input.max = localToday()
  if (!input.showPicker || input.disabled) return
  try {
    input.showPicker()
    event.preventDefault()
  } catch {
    // Keep native editing and the browser's default picker action available.
  }
}

function CurrentPlace({ resolve, apply }: {
  resolve: EditorPanelProps['resolvePosition']
  apply: (label: string) => void
}) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'idle' | 'locating' | 'denied' | 'unavailable' | 'timeout' | 'noCity'>('idle')
  const [label, setLabel] = useState('')
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  async function locate() {
    setLabel('')
    if (!navigator.geolocation) return setStatus('unavailable')
    setStatus('locating')
    try {
      const position = await new Promise<GeolocationPosition>((ok, fail) =>
        navigator.geolocation.getCurrentPosition(ok, fail, { timeout: 12000, maximumAge: 0 }))
      if (!active.current) return
      const { latitude, longitude } = position.coords
      const result = await resolve(latitude, longitude)
      if (!active.current) return
      const place = formatLocation(result.candidate, 'city_country')
      if (!place) return setStatus(result.status === 'unavailable' ? 'unavailable' : 'noCity')
      setLabel(place)
      setStatus('idle')
    } catch (error) {
      if (!active.current) return
      const code = (error as GeolocationPositionError)?.code
      setStatus(code === 1 ? 'denied' : code === 3 ? 'timeout' : 'unavailable')
    }
  }

  return <>
    <button type="button" className="btn h-11 w-11 shrink-0 !p-0" data-testid="current-place"
      title={t('editor.locate')} aria-label={t('editor.locate')} disabled={status === 'locating'} onClick={locate}>
      <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>
      </svg>
    </button>
    <div role="status" className="col-span-2 text-xs leading-relaxed empty:hidden">
      {status !== 'idle' && t('editor.position.' + status)}
      {label && <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{t('editor.nearby', { place: label })}</span>
        <button type="button" className="btn text-xs" data-testid="apply-current"
          onClick={() => { apply(label); setLabel('') }}>{t('editor.useCurrent')}</button>
      </div>}
    </div>
  </>
}

export default function EditorPanel({
  photo,
  effectiveDate,
  effectiveTime,
  settings,
  notices,
  geoAvailability,
  onSettings,
  onPhoto,
  onLocation,
  resolvePosition,
  onDetect,
  onResetDate,
  onScene,
  activeScene,
}: EditorPanelProps) {
  const { t, i18n } = useTranslation()
  const [futureBirthday, setFutureBirthday] = useState(false)
  const [revealGps, setRevealGps] = useState(false)
  const [failedTemplateThumbnails, setFailedTemplateThumbnails] = useState<Record<string, boolean>>({})
  const locationInputRef = useRef<HTMLInputElement>(null)
  const metadata = photo.metadata
  const location = photo.location
  const result = location.result
  const gps = metadata.gps
  const thumbnailLanguage = i18n.resolvedLanguage?.startsWith('zh') ? 'zh-CN' : 'en'
  const suggestionLabel = result?.candidate ? formatLocation(result.candidate, 'city_country') : undefined
  const acceptedLabel = location.acceptedCandidate
    ? formatLocation(
        location.acceptedCandidate,
        settings.locationFormat === 'custom' ? 'city_country' : settings.locationFormat,
      ) ?? formatLocation(location.acceptedCandidate, 'city_country')
    : undefined
  const manualLabel = location.choice === 'manual' ? location.manualLabel?.trim() : undefined
  const effectiveShown = Boolean(manualLabel || location.choice === 'accepted')
  const transform = getOrientationTransform(photo.renderOrientation, photo.rawWidth, photo.rawHeight)
  const dateFromCamera = metadata.status === 'valid' && Boolean(metadata.parsedDate)
  const dateState = photo.editedDate
    ? { label: t('editor.yourDate'), tone: 'border-sky-200 bg-sky-50 text-sky-700' }
    : dateFromCamera
      ? { label: t('editor.fromCamera'), tone: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
      : { label: t('editor.needsDateChip'), tone: 'border-amber-200 bg-amber-50 text-amber-800' }

  return (
    <div className="space-y-4">
      <section className="card p-5" data-testid="scene-panel">
        <h2 className="font-serif text-xl">{t('editor.sceneTitle')}</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('editor.sceneSub')}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {SCENE_PRESETS.map((preset) => {
            const active = activeScene === preset
            return (
              <button
                key={preset}
                type="button"
                data-testid={`preset-${preset}`}
                aria-pressed={active}
                onClick={() => onScene(preset)}
                className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                  active
                    ? 'border-accent bg-[#f3eadd] text-ink'
                    : 'border-line bg-white text-muted hover:border-accent/50'
                }`}
              >
                {t(`scene.${preset}`)}
              </button>
            )
          })}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-xl">{t('editor.thisPhoto')}</h2>
              <span className="chip border-line bg-paper text-muted">{t('editor.scopeThis')}</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted" title={photo.fileName}>
              {photo.fileName}
            </p>
          </div>
          <span className={`chip shrink-0 border ${dateState.tone}`} data-testid="date-status">
            {dateState.label}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <FieldLabel htmlFor="photo-date">{t('editor.dateLabel')}</FieldLabel>
            <input
              id="photo-date"
              type="date"
              onClick={openPicker}
              className="field min-h-11 min-w-0 cursor-pointer !text-base"
              data-testid="date-input"
              value={photo.editedDate}
              onChange={(event) => {
                onPhoto({ editedDate: event.target.value, editedTime: event.target.value ? photo.editedTime : '' })
              }}
            />
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {photo.editedDate
                ? t('editor.dateUsingManual')
                : dateFromCamera
                  ? t('editor.dateFromCameraPrefix', {
                      value: `${metadata.parsedDate}${metadata.parsedTime ? ` ${metadata.parsedTime}` : ''}`,
                    })
                  : t('editor.dateNoCamera')}
            </p>
          </div>
          <div>
            <FieldLabel htmlFor="photo-time">{t('editor.timeLabel')}</FieldLabel>
            <input
              id="photo-time"
              type="time"
              step={1}
              onClick={openPicker}
              className="field min-h-11 min-w-0 cursor-pointer !text-base"
              data-testid="time-input"
              value={photo.editedTime}
              disabled={!effectiveDate}
              onChange={(event) => onPhoto({ editedTime: event.target.value })}
            />
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {!effectiveDate ? t('editor.dateFirst') : effectiveTime ? t('editor.timeReal') : t('editor.timeNone')}
            </p>
          </div>
        </div>

        {photo.editedDate || photo.editedTime ? (
          <button type="button" className="btn mt-1 w-full text-xs" onClick={onResetDate}>
            {t('editor.useCameraDateAgain')}
          </button>
        ) : null}

        <div className="mt-3 rounded-xl border border-line/70 bg-paper/40 p-3">
          <FieldLabel htmlFor="photo-location">{t('editor.placeLabel')}</FieldLabel>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              id="photo-location"
              ref={locationInputRef}
              className="field min-w-0 !text-base"
              placeholder={t('editor.placePlaceholder')}
              maxLength={120}
              data-testid="location-input"
              value={location.choice === 'manual' ? location.manualLabel ?? '' : ''}
              onChange={(event) => onLocation(setManualLocation(location, event.target.value))}
            />
            <CurrentPlace key={photo.id} resolve={resolvePosition}
              apply={label => onLocation(setManualLocation(location, label))} />
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('editor.placeHint')}</p>

          <div className="mt-2" aria-live="polite" data-testid="geo-status">
            {!gps ? (
              <p className="text-xs leading-relaxed text-muted" data-testid={manualLabel ? 'geo-applied' : undefined}>
                {!manualLabel ? t('editor.noGps') : settings.showLocation
                  ? t('editor.locationShownExport') : t('editor.locationHiddenExport')}
              </p>
            ) : location.choice === 'hidden' ? (
              <div>
                <p className="text-xs leading-relaxed text-muted">{t('editor.locationHidden')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {result?.candidate ? (
                    <button
                      type="button"
                      className="btn text-xs"
                      data-testid="geo-reset"
                      onClick={() => onLocation(resetLocation(location))}
                    >
                      {t('editor.resetToSuggestion')}
                    </button>
                  ) : null}
                  <button type="button" className="btn text-xs" data-testid="detect-place" onClick={onDetect}>
                    {t('editor.detectNearby')}
                  </button>
                </div>
              </div>
            ) : effectiveShown ? (
              <div>
                <p className="text-xs font-medium text-ink" data-testid="geo-applied">
                  {manualLabel
                    ? t('editor.usingManual', { value: manualLabel })
                    : t('editor.usingSuggested', { value: acceptedLabel })}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  {settings.showLocation ? t('editor.locationShownExport') : t('editor.locationHiddenExport')}
                </p>
                {location.choice === 'accepted' ? (
                  <div className="mt-2">
                    <FieldLabel htmlFor="location-format">{t('editor.placeFormat')}</FieldLabel>
                    <select
                      id="location-format"
                      className="field"
                      data-testid="location-format"
                      value={settings.locationFormat}
                      onChange={(event) =>
                        onSettings({ locationFormat: event.target.value as LocationFormat })
                      }
                    >
                      <option value="city_country">{t('editor.formatCityCountry')}</option>
                      <option value="city_only">{t('editor.formatCityOnly')}</option>
                      <option value="country_only">{t('editor.formatCountryOnly')}</option>
                    </select>
                  </div>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-hide"
                    onClick={() => onLocation(hideLocation(location))}
                  >
                    {t('editor.hide')}
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-reset"
                    onClick={() => onLocation(resetLocation(location))}
                  >
                    {t('editor.resetToSuggestion')}
                  </button>
                </div>
              </div>
            ) : result?.status === 'loading' ? (
              <p className="text-xs leading-relaxed text-muted">{t('editor.loadingOfflinePlace')}</p>
            ) : result?.status === 'unavailable' || geoAvailability === 'unavailable' ? (
              <div>
                <p className="text-xs leading-relaxed text-amber-800">{t('editor.locationUnavailable')}</p>
                <button type="button" className="btn mt-2 text-xs" data-testid="detect-place" onClick={onDetect}>
                  {t('editor.retry')}
                </button>
              </div>
            ) : result?.status === 'suggested' && suggestionLabel ? (
              <div>
                <p className="text-xs font-medium text-ink" data-testid="geo-suggestion">
                  {t('editor.nearbySuggestion', { value: suggestionLabel })}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-accent text-xs"
                    data-testid="geo-use-suggestion"
                    onClick={() => onLocation(useSuggestion(location))}
                  >
                    {t('editor.useSuggestion')}
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-edit"
                    onClick={() => locationInputRef.current?.focus()}
                  >
                    {t('editor.edit')}
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-hide"
                    onClick={() => onLocation(hideLocation(location))}
                  >
                    {t('editor.hide')}
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('editor.suggestionNotExact')}</p>
              </div>
            ) : result?.status === 'needs_confirmation' && suggestionLabel ? (
              <div>
                <p className="text-xs font-medium text-ink" data-testid="geo-suggestion">
                  {t('editor.needReview')}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  {t('editor.closestMatch', { value: suggestionLabel })}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-use-suggestion"
                    onClick={() => onLocation(useSuggestion(location))}
                  >
                    {t('editor.useThisPlace')}
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-edit"
                    onClick={() => locationInputRef.current?.focus()}
                  >
                    {t('editor.edit')}
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-hide"
                    onClick={() => onLocation(hideLocation(location))}
                  >
                    {t('editor.hide')}
                  </button>
                </div>
              </div>
            ) : result?.status === 'invalid_gps' ? (
              <p className="text-xs leading-relaxed text-amber-800">{t('editor.invalidGps')}</p>
            ) : result?.status === 'missing_gps' ? (
              <p className="text-xs leading-relaxed text-muted">{t('editor.noGps')}</p>
            ) : result?.status === 'no_match' ? (
              <div>
                <p className="text-xs leading-relaxed text-muted" data-testid="geo-suggestion">
                  {t('editor.noNearbyCity')}
                  {result.candidate?.countryName ? ` ${t('editor.countryPrefix', { value: result.candidate.countryName })}` : ''}
                </p>
                <button type="button" className="btn mt-2 text-xs" data-testid="detect-place" onClick={onDetect}>
                  {t('editor.detectNearby')}
                </button>
              </div>
            ) : (
              <div>
                <p className="text-xs leading-relaxed text-muted">{t('editor.detectIntro')}</p>
                <button
                  type="button"
                  className="btn mt-2 text-xs"
                  data-testid="detect-place"
                  disabled={geoAvailability === 'loading'}
                  onClick={onDetect}
                >
                  {geoAvailability === 'loading' ? t('editor.loadingOfflinePlace') : t('editor.detectNearby')}
                </button>
              </div>
            )}
          </div>
        </div>

        {notices.length > 0 ? (
          <div className="mt-4 space-y-2" data-testid="photo-notices">
            {notices.map((notice) => (
              <TranslatedNotice key={`${notice.code}-${notice.message}`} notice={notice} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-serif text-xl">{t('editor.styleTitle')}</h2>
          <span className="chip border-line bg-paper text-muted">{t('editor.scopeAll')}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted">{t('editor.styleSub')}</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {TEMPLATE_LIST.map((template) => {
            const active = settings.template === template.id
            const labelKey = `templateLabels.${template.id}`
            return (
              <button
                key={template.id}
                type="button"
                data-testid={`template-${template.id}`}
                onClick={() => onSettings({ template: template.id as TemplateId })}
                className={`rounded-xl border p-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active ? 'border-accent ring-2 ring-accent/20' : 'border-line hover:border-accent/50'
                }`}
                aria-pressed={active}
              >
                <span className="mb-2 flex h-20 w-full items-center justify-center overflow-hidden rounded-md border border-black/5 bg-paper/60 p-1">
                  {failedTemplateThumbnails[`${template.id}-${thumbnailLanguage}`] ? (
                    <span
                      aria-hidden="true"
                      className="flex h-full w-full flex-col justify-end gap-1 rounded-sm border border-black/5 px-2 pb-1.5"
                      style={{ background: template.defaultColor }}
                    >
                      <span className="h-1 w-9 rounded-full" style={{ background: pickTextColors(template.defaultColor).primary }} />
                      <span className="h-0.5 w-6 rounded-full" style={{ background: pickTextColors(template.defaultColor).secondary }} />
                    </span>
                  ) : (
                    <img
                      data-testid={`template-thumbnail-${template.id}`}
                      src={`${import.meta.env.BASE_URL}template-thumbnails/${template.id}-${thumbnailLanguage}.jpg`}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain"
                      onError={() => setFailedTemplateThumbnails((current) => ({ ...current, [`${template.id}-${thumbnailLanguage}`]: true }))}
                    />
                  )}
                </span>
                <span className="block text-[11px] font-semibold leading-tight text-ink">{t(labelKey)}</span>
                <span className="mt-0.5 block text-[10px] leading-tight text-muted">
                  {t(`${labelKey}-desc`)}
                </span>
              </button>
            )
          })}
        </div>

        {/* CR-005 Color picker */}
        <div className="mt-4 rounded-xl border border-line bg-white/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {t('editorColor.title')}
            </p>
            <button
              type="button"
              className="text-[11px] text-accent underline-offset-2 hover:underline"
              onClick={() => {
                const colors = { ...(settings.templateColors ?? {}) }
                delete colors[settings.template]
                onSettings({ templateColors: colors })
              }}
            >
              {t('editorColor.restoreDefault')}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {(() => {
              const current =
                settings.templateColors?.[settings.template] ?? TEMPLATES[settings.template].defaultColor
              const palette = TEMPLATES[settings.template].kind === 'retro-overlay' ? RETRO_PALETTE_COLORS : PALETTE_COLORS
              return (
                <>
                  {palette.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={c}
                      aria-pressed={current.toLowerCase() === c.toLowerCase()}
                      onClick={() => {
                        const colors = { ...(settings.templateColors ?? {}), [settings.template]: c }
                        onSettings({ templateColors: colors })
                      }}
                      className={`h-7 w-7 rounded-full border transition ${
                        current.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-accent ring-offset-1' : 'border-line'
                      }`}
                      style={{ background: c }}
                    />
                  ))}
                  <label className="flex items-center gap-1.5 text-[11px] text-muted">
                    <span
                      className="inline-block h-7 w-7 cursor-pointer rounded-full border border-line"
                      style={{
                        background: current,
                      }}
                    >
                      <input
                        type="color"
                        className="h-full w-full cursor-pointer opacity-0"
                        value={current}
                        onChange={(e) => {
                          const value = e.target.value
                          if (!isValidHexColor(value)) return
                          const colors = { ...(settings.templateColors ?? {}), [settings.template]: value }
                          onSettings({ templateColors: colors })
                        }}
                      />
                    </span>
                    <span className="font-mono">{current}</span>
                  </label>
                </>
              )
            })()}
          </div>
          {TEMPLATES[settings.template].kind === 'retro-overlay' ? (
            <p className="mt-2 text-[10px] leading-snug text-muted">{t('editorColor.retroHint')}</p>
          ) : null}
        </div>

        <div className="mt-4 divide-y divide-line/70 border-t border-line/70">
          <Switch
            checked={settings.showDate}
            onChange={(value) => onSettings({ showDate: value })}
            label={t('editor.toggleDate')}
            hint={t('editor.toggleDateHint')}
            testId="toggle-show-date"
          />
          <Switch
            checked={settings.showTime}
            onChange={(value) => onSettings({ showTime: value })}
            label={t('editor.toggleTime')}
            hint={effectiveTime ? t('editor.toggleTimeHintAvailable') : t('editor.toggleTimeHintUnavailable')}
            testId="toggle-show-time"
          />
          <Switch
            checked={settings.showLocation}
            onChange={(value) => onSettings({ showLocation: value })}
            label={t('editor.toggleLocation')}
            hint={t('editor.toggleLocationHint')}
            testId="toggle-show-location"
          />
          <Switch
            checked={settings.showBabyAge}
            onChange={(value) => onSettings({ showBabyAge: value })}
            label={t('editor.toggleBabyAge')}
            hint={t('editor.toggleBabyAgeHint')}
            testId="toggle-show-baby-age"
          />
          {settings.showBabyAge ? (
            <div className="py-2 pl-0">
              <FieldLabel htmlFor="baby-birthday">{t('editor.birthday')}</FieldLabel>
              <input
                id="baby-birthday"
                type="date"
                max={localToday()}
                onClick={openPicker}
                className="field min-h-11 min-w-0 cursor-pointer !text-base"
                data-testid="baby-birthday"
                onFocus={() => setFutureBirthday(false)}
                value={settings.babyBirthDate}
                onChange={({ currentTarget }) => {
                  const future = currentTarget.validity.rangeOverflow || currentTarget.value > localToday()
                  setFutureBirthday(future)
                  if (!future) {
                    onSettings({ babyBirthDate: currentTarget.value })
                  }
                }}
              />
              {futureBirthday && <p className="mt-1 text-xs text-amber-800" role="alert">{t('editor.birthLimit')}</p>}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <FieldLabel htmlFor="age-format">{t('editor.ageStyle')}</FieldLabel>
                  <select
                    id="age-format"
                    className="field"
                    value={settings.ageFormat}
                    onChange={(event) =>
                      onSettings({ ageFormat: event.target.value === 'short' ? 'short' : 'long' })
                    }
                  >
                    <option value="long">{t('editor.ageLong')}</option>
                    <option value="short">{t('editor.ageShort')}</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="date-format">{t('editor.dateStyle')}</FieldLabel>
                  <select
                    id="date-format"
                    className="field"
                    value={settings.dateFormat}
                    onChange={(event) => onSettings({ dateFormat: event.target.value as DateFormatId })}
                  >
                    {(Object.keys(DATE_FORMAT_LABELS) as DateFormatId[]).map((id) => (
                      <option key={id} value={id}>
                        {DATE_FORMAT_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : null}
          <Switch
            checked={settings.showNickname}
            onChange={(value) => onSettings({ showNickname: value })}
            label={t('editor.toggleName')}
            hint={settings.showNickname ? undefined : t('editor.toggleNameHint')}
            testId="toggle-show-nickname"
          />
          {settings.showNickname ? (
            <div className="pb-3">
              <input
                className="field"
                aria-label={t('editor.toggleName')}
                placeholder={t('editor.nicknamePlaceholder')}
                maxLength={40}
                data-testid="nickname-input"
                value={settings.nickname}
                onChange={(event) => onSettings({ nickname: event.target.value })}
              />
            </div>
          ) : null}
          <Switch
            checked={settings.showNote}
            onChange={(value) => onSettings({ showNote: value })}
            label={t('editor.toggleNote')}
            hint={t('editor.toggleNoteHint')}
            testId="toggle-show-note"
          />
          {settings.showNote ? (
            <div className="pb-3">
              <input
                className="field"
                placeholder={t('editor.notePlaceholder')}
                maxLength={160}
                data-testid="note-input"
                value={settings.customNote}
                onChange={(event) => onSettings({ customNote: event.target.value })}
              />
            </div>
          ) : null}
        </div>

        <details className="mt-3 rounded-lg border border-line/70 bg-paper/60 px-3 py-2" data-testid="more-options">
          <summary className="cursor-pointer text-xs font-semibold text-ink">{t('editor.moreOptions')}</summary>
          <div className="mt-2">
            {!settings.showBabyAge ? (
              <div className="mb-3">
                <FieldLabel htmlFor="date-format-more">{t('editor.dateStyle')}</FieldLabel>
                <select
                  id="date-format-more"
                  className="field"
                  value={settings.dateFormat}
                  onChange={(event) => onSettings({ dateFormat: event.target.value as DateFormatId })}
                >
                  {(Object.keys(DATE_FORMAT_LABELS) as DateFormatId[]).map((id) => (
                    <option key={id} value={id}>
                      {DATE_FORMAT_LABELS[id]}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="mb-3">
              <FieldLabel htmlFor="output-lang">{t('editor.outputLang')}</FieldLabel>
              <select
                id="output-lang"
                className="field"
                data-testid="output-lang"
                value={settings.outputLang}
                onChange={(event) => onSettings({ outputLang: event.target.value as OutputLang })}
              >
                <option value="en">{t('editor.outputEnglish')}</option>
                <option value="zh-CN">{t('editor.outputChinese')}</option>
              </select>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('editor.outputLangHint')}</p>
            </div>
            <Switch
              checked={settings.timeFormat === '12h'}
              onChange={(value) => onSettings({ timeFormat: value ? '12h' : '24h' })}
              label={t('editor.toggle12h')}
              hint={t('editor.toggle12hHint')}
              testId="toggle-time-format"
            />
            <Switch
              checked={settings.showCoordinates}
              onChange={(value) => onSettings({ showCoordinates: value })}
              label={t('editor.toggleGps')}
              hint={photo.metadata.gps ? t('editor.toggleGpsHintOn') : t('editor.toggleGpsHintNone')}
              testId="toggle-show-coordinates"
            />
          </div>
        </details>
      </section>

      <details className="card px-5 py-3" data-testid="advanced-info">
        <summary className="cursor-pointer text-sm font-semibold text-ink">{t('editor.advancedInfo')}</summary>
        <dl className="mt-3 space-y-0 text-sm">
          <Row label={t('editor.rowFile')}>{photo.fileName}</Row>
          <Row label={t('editor.rowType')}>
            {photo.kind.toUpperCase()} · {formatBytes(photo.size)}
          </Row>
          <Row label={t('editor.rowDecoded')}>
            <span data-testid="decoded-size">
              {photo.rawWidth} × {photo.rawHeight} px
            </span>
          </Row>
          <Row label={t('editor.rowOrientation')}>
            {orientationLabel(photo.renderOrientation)}
            {transform.swapAxes ? ` · upright ${transform.outputWidth} × ${transform.outputHeight} px` : ''}
          </Row>
          <Row label={t('editor.rowDateTimeOriginal')}>
            {metadata.rawDateTimeOriginal ? (
              <span className="font-mono text-[12px]" data-testid="raw-datetime">
                {metadata.rawDateTimeOriginal}
              </span>
            ) : (
              <span className="text-muted">{t('editor.rowNotProvided')}</span>
            )}
          </Row>
          <Row label={t('editor.rowOffset')}>
            {metadata.rawOffsetTimeOriginal ?? <span className="text-muted">{t('editor.rowNotProvidedShort')}</span>}
          </Row>
          <Row label={t('editor.rowCamera')}>
            {[metadata.cameraMake, metadata.cameraModel].filter(Boolean).join(' ') || (
              <span className="text-muted">{t('editor.rowNotProvidedShort')}</span>
            )}
          </Row>
          <Row label={t('editor.rowGps')}>
            {metadata.gps ? (
              <span>
                <span className="text-muted">{t('editor.rowGpsPresent')}</span>
                <button
                  type="button"
                  className="ml-2 rounded border border-line px-2 py-0.5 text-[11px] font-medium hover:border-accent/60"
                  data-testid="gps-reveal"
                  onClick={() => setRevealGps((value) => !value)}
                >
                  {revealGps ? t('editor.rowGpsHide') : t('editor.rowGpsShow')}
                </button>
                {revealGps ? (
                  <span className="mt-1 block font-mono text-[12px]" data-testid="gps-value">
                    {metadata.gps.latitude.toFixed(6)}, {metadata.gps.longitude.toFixed(6)}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-muted">{t('editor.rowGpsNone')}</span>
            )}
          </Row>
          {photo.decoder ? (
            <Row label={t('editor.rowHeicDecoder')}>
              {photo.decoder === 'wasm' ? t('editor.rowHeicWasm') : t('editor.rowHeicNative')}
            </Row>
          ) : null}
        </dl>
        <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
          {t('editor.exifDisclaimer')}
        </p>
      </details>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 py-2 last:border-b-0">
      <dt className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm leading-relaxed text-ink">{children}</dd>
    </div>
  )
}
