import { useRef, useState, type ReactNode } from 'react'
import type { PhotoRecord } from '@/app/types'
import type { StampNotice, StampSettings } from '@/features/stamp/content'
import { DATE_FORMAT_LABELS, type DateFormatId } from '@/features/date/displayDate'
import { TEMPLATE_LIST, type TemplateId } from '@/features/render/templates'
import { getOrientationTransform, orientationLabel } from '@/features/render/orientation'
import { formatLocation } from '@/features/geo/location-format'
import { hideLocation, resetLocation, setManualLocation, useSuggestion } from '@/features/geo/photoLocation'
import type { GeoAvailability, PhotoLocation } from '@/features/geo/types'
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
  onDetect: () => void
  onResetDate: () => void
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
  onDetect,
  onResetDate,
}: EditorPanelProps) {
  const [revealGps, setRevealGps] = useState(false)
  const locationInputRef = useRef<HTMLInputElement>(null)
  const metadata = photo.metadata
  const location = photo.location
  const result = location.result
  const gps = metadata.gps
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
    ? { label: 'Your date', tone: 'border-sky-200 bg-sky-50 text-sky-700' }
    : dateFromCamera
      ? { label: 'From camera', tone: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
      : { label: 'Needs a date', tone: 'border-amber-200 bg-amber-50 text-amber-800' }

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl">This photo</h2>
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
            <FieldLabel htmlFor="photo-date">Date on this photo</FieldLabel>
            <input
              id="photo-date"
              type="date"
              className="field"
              data-testid="date-input"
              value={photo.editedDate}
              onChange={(event) => {
                onPhoto({ editedDate: event.target.value, editedTime: event.target.value ? photo.editedTime : '' })
              }}
            />
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {photo.editedDate
                ? 'Using the date you entered.'
                : dateFromCamera
                  ? `Camera date: ${metadata.parsedDate}${metadata.parsedTime ? ` ${metadata.parsedTime}` : ''}`
                  : 'No camera date was found. Add one if you want a date on the stamp.'}
            </p>
          </div>
          <div>
            <FieldLabel htmlFor="photo-time">Time (optional)</FieldLabel>
            <input
              id="photo-time"
              type="time"
              step={1}
              className="field"
              data-testid="time-input"
              value={photo.editedTime}
              disabled={!effectiveDate}
              onChange={(event) => onPhoto({ editedTime: event.target.value })}
            />
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {effectiveTime
                ? 'Only a real or entered time is used.'
                : 'No trustworthy time for this photo.'}
            </p>
          </div>
        </div>

        {photo.editedDate || photo.editedTime ? (
          <button type="button" className="btn mt-1 w-full text-xs" onClick={onResetDate}>
            Use the camera date again
          </button>
        ) : null}

        <div className="mt-3 rounded-xl border border-line/70 bg-paper/40 p-3">
          <FieldLabel htmlFor="photo-location">Place (optional)</FieldLabel>
          <input
            id="photo-location"
            ref={locationInputRef}
            className="field"
            placeholder="Kyoto, Japan"
            maxLength={120}
            data-testid="location-input"
            value={manualLabel ?? ''}
            onChange={(event) => onLocation(setManualLocation(location, event.target.value))}
          />
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Type a place yourself, or detect one from this photo&apos;s GPS. Nothing is sent anywhere.
          </p>

          <div className="mt-2" aria-live="polite" data-testid="geo-status">
            {!gps ? (
              <p className="text-xs leading-relaxed text-muted">No GPS data in this photo. Enter a place manually.</p>
            ) : location.choice === 'hidden' ? (
              <div>
                <p className="text-xs leading-relaxed text-muted">Location is hidden for this photo.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {result?.candidate ? (
                    <button
                      type="button"
                      className="btn text-xs"
                      data-testid="geo-reset"
                      onClick={() => onLocation(resetLocation(location))}
                    >
                      Reset to suggestion
                    </button>
                  ) : null}
                  <button type="button" className="btn text-xs" data-testid="detect-place" onClick={onDetect}>
                    Detect nearby places
                  </button>
                </div>
              </div>
            ) : effectiveShown ? (
              <div>
                <p className="text-xs font-medium text-ink" data-testid="geo-applied">
                  {manualLabel ? `Using “${manualLabel}”` : `Using nearby place: ${acceptedLabel}`}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  {settings.showLocation
                    ? 'Location will appear on your exported photo.'
                    : 'Turn on Location below to show it on the photo.'}
                </p>
                {location.choice === 'accepted' ? (
                  <div className="mt-2">
                    <FieldLabel htmlFor="location-format">Place format</FieldLabel>
                    <select
                      id="location-format"
                      className="field"
                      data-testid="location-format"
                      value={settings.locationFormat}
                      onChange={(event) =>
                        onSettings({ locationFormat: event.target.value as LocationFormat })
                      }
                    >
                      <option value="city_country">City, Country</option>
                      <option value="city_only">City only</option>
                      <option value="country_only">Country only</option>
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
                    Hide
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-reset"
                    onClick={() => onLocation(resetLocation(location))}
                  >
                    Reset to suggestion
                  </button>
                </div>
              </div>
            ) : result?.status === 'loading' ? (
              <p className="text-xs leading-relaxed text-muted">Loading offline place data…</p>
            ) : result?.status === 'unavailable' || geoAvailability === 'unavailable' ? (
              <div>
                <p className="text-xs leading-relaxed text-amber-800">
                  Location data unavailable. You can still enter a place.
                </p>
                <button type="button" className="btn mt-2 text-xs" data-testid="detect-place" onClick={onDetect}>
                  Retry
                </button>
              </div>
            ) : result?.status === 'suggested' && suggestionLabel ? (
              <div>
                <p className="text-xs font-medium text-ink" data-testid="geo-suggestion">
                  Nearby place suggestion: {suggestionLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-accent text-xs"
                    data-testid="geo-use-suggestion"
                    onClick={() => onLocation(useSuggestion(location))}
                  >
                    Use suggestion
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-edit"
                    onClick={() => locationInputRef.current?.focus()}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-hide"
                    onClick={() => onLocation(hideLocation(location))}
                  >
                    Hide
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  This is a nearby place suggestion, not an exact address.
                </p>
              </div>
            ) : result?.status === 'needs_confirmation' && suggestionLabel ? (
              <div>
                <p className="text-xs font-medium text-ink" data-testid="geo-suggestion">
                  We couldn&apos;t confirm the nearby place. Please review.
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Closest match: {suggestionLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-use-suggestion"
                    onClick={() => onLocation(useSuggestion(location))}
                  >
                    Use this place
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-edit"
                    onClick={() => locationInputRef.current?.focus()}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="geo-hide"
                    onClick={() => onLocation(hideLocation(location))}
                  >
                    Hide
                  </button>
                </div>
              </div>
            ) : result?.status === 'invalid_gps' ? (
              <p className="text-xs leading-relaxed text-amber-800">This photo has invalid GPS data.</p>
            ) : result?.status === 'missing_gps' ? (
              <p className="text-xs leading-relaxed text-muted">No GPS data in this photo. Enter a place manually.</p>
            ) : result?.status === 'no_match' ? (
              <div>
                <p className="text-xs leading-relaxed text-muted" data-testid="geo-suggestion">
                  No nearby city found.
                  {result.candidate?.countryName ? ` Country: ${result.candidate.countryName}.` : ''}
                </p>
                <button type="button" className="btn mt-2 text-xs" data-testid="detect-place" onClick={onDetect}>
                  Detect nearby places
                </button>
              </div>
            ) : (
              <div>
                <p className="text-xs leading-relaxed text-muted">
                  Detect a nearby place from this photo&apos;s GPS. Data is downloaded once and stays on your device.
                </p>
                <button
                  type="button"
                  className="btn mt-2 text-xs"
                  data-testid="detect-place"
                  disabled={geoAvailability === 'loading'}
                  onClick={onDetect}
                >
                  {geoAvailability === 'loading' ? 'Loading offline place data…' : 'Detect nearby places'}
                </button>
              </div>
            )}
          </div>
        </div>

        {notices.length > 0 ? (
          <div className="mt-4 space-y-2" data-testid="photo-notices">
            {notices.map((notice) => (
              <p
                key={notice.code}
                className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                  notice.level === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-line bg-paper text-muted'
                }`}
              >
                {notice.message}
              </p>
            ))}
          </div>
        ) : null}
      </section>

      <section className="card p-5">
        <h2 className="font-serif text-xl">Style</h2>
        <p className="mt-0.5 text-xs text-muted">The bar sits below the photo. Nothing is covered.</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {TEMPLATE_LIST.map((template) => {
            const active = settings.template === template.id
            return (
              <button
                key={template.id}
                type="button"
                data-testid={`template-${template.id}`}
                onClick={() => onSettings({ template: template.id as TemplateId })}
                className={`rounded-xl border p-2 text-left transition ${
                  active ? 'border-accent ring-2 ring-accent/20' : 'border-line hover:border-accent/50'
                }`}
                aria-pressed={active}
              >
                <span
                  className="mb-2 flex h-9 flex-col justify-end gap-1 rounded-md border border-black/5 px-2 pb-1.5"
                  style={{ background: template.background }}
                >
                  <span className="h-1 w-9 rounded-full" style={{ background: template.primary }} />
                  <span className="h-0.5 w-6 rounded-full" style={{ background: template.secondary }} />
                </span>
                <span className="block text-[11px] font-semibold leading-tight text-ink">{template.label}</span>
                <span className="mt-0.5 block text-[10px] leading-tight text-muted">{template.description}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-4 divide-y divide-line/70 border-t border-line/70">
          <Switch
            checked={settings.showDate}
            onChange={(value) => onSettings({ showDate: value })}
            label="Date"
            hint="Uses the camera date, or the date you entered."
            testId="toggle-show-date"
          />
          <Switch
            checked={settings.showTime}
            onChange={(value) => onSettings({ showTime: value })}
            label="Time"
            hint={effectiveTime ? 'A trustworthy time is available.' : 'No time will be shown until one exists.'}
            testId="toggle-show-time"
          />
          <Switch
            checked={settings.showLocation}
            onChange={(value) => onSettings({ showLocation: value })}
            label="Location"
            hint="Your chosen place. Nothing is looked up online."
            testId="toggle-show-location"
          />
          <Switch
            checked={settings.showBabyAge}
            onChange={(value) => onSettings({ showBabyAge: value })}
            label="Baby age"
            hint="Calculated from the birthday and the photo date."
            testId="toggle-show-baby-age"
          />
          {settings.showBabyAge ? (
            <div className="py-2 pl-0">
              <FieldLabel htmlFor="baby-birthday">Birthday</FieldLabel>
              <input
                id="baby-birthday"
                type="date"
                className="field"
                data-testid="baby-birthday"
                value={settings.babyBirthDate}
                onChange={(event) => onSettings({ babyBirthDate: event.target.value })}
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <FieldLabel htmlFor="age-format">Age style</FieldLabel>
                  <select
                    id="age-format"
                    className="field"
                    value={settings.ageFormat}
                    onChange={(event) =>
                      onSettings({ ageFormat: event.target.value === 'short' ? 'short' : 'long' })
                    }
                  >
                    <option value="long">2 Years, 4 Months</option>
                    <option value="short">2Y 4M</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="date-format">Date style</FieldLabel>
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
            label="Name"
            hint="A name or nickname for your little one."
            testId="toggle-show-nickname"
          />
          {settings.showNickname ? (
            <div className="pb-3">
              <input
                className="field"
                placeholder="Emma"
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
            label="Note"
            hint="A few words for this moment."
            testId="toggle-show-note"
          />
          {settings.showNote ? (
            <div className="pb-3">
              <input
                className="field"
                placeholder="First trip to the sea"
                maxLength={160}
                data-testid="note-input"
                value={settings.customNote}
                onChange={(event) => onSettings({ customNote: event.target.value })}
              />
            </div>
          ) : null}
        </div>

        <details className="mt-3 rounded-lg border border-line/70 bg-paper/60 px-3 py-2">
          <summary className="cursor-pointer text-xs font-semibold text-ink">More options</summary>
          <div className="mt-2">
            {!settings.showBabyAge ? (
              <div className="mb-3">
                <FieldLabel htmlFor="date-format-more">Date style</FieldLabel>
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
            <Switch
              checked={settings.timeFormat === '12h'}
              onChange={(value) => onSettings({ timeFormat: value ? '12h' : '24h' })}
              label="12-hour time"
              hint="Turn off for 24-hour time."
              testId="toggle-time-format"
            />
            <Switch
              checked={settings.showCoordinates}
              onChange={(value) => onSettings({ showCoordinates: value })}
              label="Exact GPS coordinates"
              hint={
                photo.metadata.gps
                  ? 'Off by default. Coordinates are printed only when you turn this on.'
                  : 'This photo has no GPS coordinates.'
              }
              testId="toggle-show-coordinates"
            />
          </div>
        </details>
      </section>

      <details className="card px-5 py-3" data-testid="advanced-info">
        <summary className="cursor-pointer text-sm font-semibold text-ink">
          Photo details &amp; EXIF
        </summary>
        <dl className="mt-3 space-y-0 text-sm">
          <Row label="File">{photo.fileName}</Row>
          <Row label="Type">
            {photo.kind.toUpperCase()} · {formatBytes(photo.size)}
          </Row>
          <Row label="Decoded">
            <span data-testid="decoded-size">
              {photo.rawWidth} × {photo.rawHeight} px
            </span>
          </Row>
          <Row label="Orientation">
            {orientationLabel(photo.renderOrientation)}
            {transform.swapAxes
              ? ` · upright ${transform.outputWidth} × ${transform.outputHeight} px`
              : ''}
          </Row>
          <Row label="DateTimeOriginal">
            {metadata.rawDateTimeOriginal ? (
              <span className="font-mono text-[12px]" data-testid="raw-datetime">
                {metadata.rawDateTimeOriginal}
              </span>
            ) : (
              <span className="text-muted">Not provided — no date was invented</span>
            )}
          </Row>
          <Row label="Offset">
            {metadata.rawOffsetTimeOriginal ?? <span className="text-muted">Not provided</span>}
          </Row>
          <Row label="Camera">
            {[metadata.cameraMake, metadata.cameraModel].filter(Boolean).join(' ') || (
              <span className="text-muted">Not provided</span>
            )}
          </Row>
          <Row label="GPS">
            {metadata.gps ? (
              <span>
                <span className="text-muted">Present · hidden by default</span>
                <button
                  type="button"
                  className="ml-2 rounded border border-line px-2 py-0.5 text-[11px] font-medium hover:border-accent/60"
                  data-testid="gps-reveal"
                  onClick={() => setRevealGps((value) => !value)}
                >
                  {revealGps ? 'Hide' : 'Show'}
                </button>
                {revealGps ? (
                  <span className="mt-1 block font-mono text-[12px]" data-testid="gps-value">
                    {metadata.gps.latitude.toFixed(6)}, {metadata.gps.longitude.toFixed(6)}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-muted">None</span>
            )}
          </Row>
          {photo.decoder ? <Row label="HEIC decoder">{photo.decoder === 'wasm' ? 'Browser WASM' : 'Built-in browser decoder'}</Row> : null}
        </dl>
        <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
          File modified time and dates in filenames are never treated as capture dates. GPS
          stays in this tab and is removed from every export unless you explicitly print it.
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
