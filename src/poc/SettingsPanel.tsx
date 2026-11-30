import { TEMPLATE_LIST } from '@/features/render/templates'
import type { StampSettings } from '@/features/stamp/content'

interface SettingsPanelProps {
  settings: StampSettings
  onChange: (patch: Partial<StampSettings>) => void
  manualDate: string
  manualTime: string
  onManualDate: (value: string) => void
  onManualTime: (value: string) => void
  onClearManual: () => void
  hasExifDate: boolean
  hasEffectiveTime: boolean
  locationLabel: string
  note: string
  onLocationLabel: (value: string) => void
  onNote: (value: string) => void
}

function Toggle({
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
    <label className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2">
      <input
        type="checkbox"
        checked={checked}
        data-testid={testId}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-[#8a5a3b]"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs leading-relaxed text-muted">{hint}</span> : null}
      </span>
    </label>
  )
}

export default function SettingsPanel({
  settings,
  onChange,
  manualDate,
  manualTime,
  onManualDate,
  onManualTime,
  onClearManual,
  hasExifDate,
  hasEffectiveTime,
  locationLabel,
  note,
  onLocationLabel,
  onNote,
}: SettingsPanelProps) {
  return (
    <section className="card p-5">
      <h2 className="font-serif text-lg">Stamp settings</h2>
      <p className="mt-0.5 text-xs text-muted">
        Changes refresh the preview immediately. The photo body is never covered or cropped.
      </p>

      <div className="mt-4">
        <span className="label">Template</span>
        <div className="grid grid-cols-3 gap-2">
          {TEMPLATE_LIST.map((template) => {
            const active = settings.template === template.id
            return (
              <button
                key={template.id}
                type="button"
                onClick={() => onChange({ template: template.id })}
                className={`rounded-lg border p-2 text-left transition ${
                  active ? 'border-accent ring-2 ring-accent/20' : 'border-line hover:border-accent/50'
                }`}
              >
                <span
                  className="mb-2 flex h-8 items-end rounded border border-black/5 px-2 pb-1"
                  style={{ background: template.background }}
                >
                  <span className="h-1 w-8 rounded-full" style={{ background: template.primary }} />
                </span>
                <span className="block text-[11px] font-semibold leading-tight">{template.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-4 border-t border-line/70 pt-2">
        <Toggle
          checked={settings.showDate}
          onChange={(value) => onChange({ showDate: value })}
          label="Show capture date"
          hint="Requires a real EXIF date or a date you enter below. Nothing is guessed."
          testId="toggle-show-date"
        />
        <Toggle
          checked={settings.showTime}
          onChange={(value) => onChange({ showTime: value })}
          label="Show capture time"
          hint={
            hasEffectiveTime
              ? 'A trusted time is available.'
              : 'No trusted time for this photo. Enable only after entering a time manually.'
          }
        />
        <Toggle
          checked={settings.showLocation}
          onChange={(value) => onChange({ showLocation: value })}
          label="Show location label"
          hint="You type this yourself. No map API or reverse geocoding is used."
          testId="toggle-show-location"
        />
        {settings.showLocation ? (
          <input
            className="field mt-1 mb-2"
            placeholder="e.g. Kyoto, Japan"
            value={locationLabel}
            maxLength={120}
            onChange={(event) => onLocationLabel(event.target.value)}
          />
        ) : null}
        <Toggle
          checked={settings.showNote}
          onChange={(value) => onChange({ showNote: value })}
          label="Show a custom note"
          hint="Empty notes take no space in the bar."
          testId="toggle-show-note"
        />
        {settings.showNote ? (
          <input
            className="field mt-1 mb-2"
            placeholder="e.g. First trip to the sea"
            value={note}
            maxLength={160}
            onChange={(event) => onNote(event.target.value)}
          />
        ) : null}
      </div>

      <div className="mt-4 border-t border-line/70 pt-4">
        <span className="label">Manual date correction</span>
        <p className="mb-2 text-xs leading-relaxed text-muted">
          {hasExifDate
            ? 'Leave both fields empty to use the original EXIF date. Entering one does not modify the source file.'
            : 'No trusted EXIF date was found. Enter the real capture date yourself, or turn the date field off.'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="manual-date">
              Date
            </label>
            <input
              id="manual-date"
              type="date"
              className="field"
              value={manualDate}
              onChange={(event) => onManualDate(event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="manual-time">
              Time (optional)
            </label>
            <input
              id="manual-time"
              type="time"
              step="1"
              className="field"
              value={manualTime}
              disabled={!manualDate}
              onChange={(event) => onManualTime(event.target.value)}
            />
          </div>
        </div>
        {manualDate || manualTime ? (
          <button type="button" className="btn mt-2 w-full" onClick={onClearManual}>
            Clear manual date and use EXIF again
          </button>
        ) : null}
      </div>

      <div className="mt-4 border-t border-line/70 pt-4">
        <label className="label" htmlFor="quality">
          JPEG quality · {settings.jpegQuality.toFixed(2)}
        </label>
        <input
          id="quality"
          type="range"
          min={0.6}
          max={1}
          step={0.01}
          value={settings.jpegQuality}
          onChange={(event) => onChange({ jpegQuality: Number(event.target.value) })}
          className="w-full accent-[#8a5a3b]"
        />
        <p className="mt-1 text-xs text-muted">
          Default 0.92. Higher quality means larger files. JPEG is re-encoded; lossless output is not promised.
        </p>
      </div>
    </section>
  )
}
