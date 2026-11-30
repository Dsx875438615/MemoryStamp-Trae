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
      <h2 className="font-serif text-lg">水印设置</h2>
      <p className="mt-0.5 text-xs text-muted">
        修改后立即刷新预览，照片主体不会被遮挡或裁剪。
      </p>

      <div className="mt-4">
        <span className="label">模板</span>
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
          label="显示拍摄日期"
          hint="需要真实的 EXIF 日期，或你在下方手动输入日期。不会猜测。"
          testId="toggle-show-date"
        />
        <Toggle
          checked={settings.showTime}
          onChange={(value) => onChange({ showTime: value })}
          label="显示拍摄时间"
          hint={
            hasEffectiveTime
              ? '已有可信时间。'
              : '这张照片没有可信时间。请先手动输入时间再开启。'
          }
        />
        <Toggle
          checked={settings.showLocation}
          onChange={(value) => onChange({ showLocation: value })}
          label="显示地点文字"
          hint="由你手动输入，不使用地图 API 或逆地理编码。"
          testId="toggle-show-location"
        />
        {settings.showLocation ? (
          <input
            className="field mt-1 mb-2"
            placeholder="例如：日本京都"
            value={locationLabel}
            maxLength={120}
            onChange={(event) => onLocationLabel(event.target.value)}
          />
        ) : null}
        <Toggle
          checked={settings.showNote}
          onChange={(value) => onChange({ showNote: value })}
          label="显示自定义备注"
          hint="备注为空时不会占用信息条空间。"
          testId="toggle-show-note"
        />
        {settings.showNote ? (
          <input
            className="field mt-1 mb-2"
            placeholder="例如：第一次看海"
            value={note}
            maxLength={160}
            onChange={(event) => onNote(event.target.value)}
          />
        ) : null}
      </div>

      <div className="mt-4 border-t border-line/70 pt-4">
        <span className="label">手动校正日期</span>
        <p className="mb-2 text-xs leading-relaxed text-muted">
          {hasExifDate
            ? '两项都留空则使用原始 EXIF 日期。输入不会修改源文件。'
            : '未找到可信的 EXIF 日期。请手动输入真实拍摄日期，或关闭日期字段。'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="manual-date">
              日期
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
              时间（可选）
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
            清除手动日期，改用 EXIF
          </button>
        ) : null}
      </div>

      <div className="mt-4 border-t border-line/70 pt-4">
        <label className="label" htmlFor="quality">
          JPEG 质量 · {settings.jpegQuality.toFixed(2)}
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
          默认 0.92。质量越高文件越大。JPEG 会重新编码，不承诺无损输出。
        </p>
      </div>
    </section>
  )
}
