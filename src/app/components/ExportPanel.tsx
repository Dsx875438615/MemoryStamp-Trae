import type { ExportState } from '@/app/types'
import { formatBytes } from '@/utils/fileRules'

interface ExportPanelProps {
  state: ExportState
  selectedCount: number
  totalCount: number
  missingDates: number
  quality: number
  onQuality: (value: number) => void
  onCreate: () => void
  onCancel: () => void
  disabledReason: string | null
}

export default function ExportPanel({
  state,
  selectedCount,
  totalCount,
  missingDates,
  quality,
  onQuality,
  onCreate,
  onCancel,
  disabledReason,
}: ExportPanelProps) {
  const running = state.status === 'running'
  const percent = state.total > 0 ? Math.round((state.completed / state.total) * 100) : 0
  const parts = state.parts

  return (
    <section className="card overflow-hidden" aria-labelledby="export-heading">
      <div className="border-b border-line/70 bg-[#fbf8f2] px-5 py-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="export-heading" className="font-serif text-xl">
              Create your photos
            </h2>
            <p className="mt-1 text-xs text-muted" data-testid="export-summary">
              {selectedCount} of {totalCount} selected · JPEG · 25 photos per ZIP
            </p>
          </div>
          {missingDates > 0 ? (
            <span className="chip border-amber-200 bg-amber-50 text-amber-800" data-testid="needs-date-count">
              {missingDates} need a date
            </span>
          ) : null}
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="quality" className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            JPEG quality
          </label>
          <span className="text-xs font-medium text-ink" data-testid="quality-value">
            {quality.toFixed(2)}
          </span>
        </div>
        <input
          id="quality"
          type="range"
          min={0.6}
          max={1}
          step={0.01}
          value={quality}
          disabled={running}
          onChange={(event) => onQuality(Number(event.target.value))}
          className="mt-2 w-full accent-[#a96b4f]"
        />
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Higher quality means larger files. Exports are re-encoded JPEGs, not lossless copies.
        </p>

        <button
          type="button"
          className="btn-accent mt-4 w-full justify-center py-3 text-base"
          data-testid="create-button"
          onClick={onCreate}
          disabled={Boolean(disabledReason) || running}
        >
          {running ? `Creating ${state.completed} of ${state.total}…` : `Create ${selectedCount || ''} photo${selectedCount === 1 ? '' : 's'}`}
        </button>
        {disabledReason && !running ? (
          <p className="mt-2 text-xs leading-relaxed text-amber-800" data-testid="export-disabled-reason">
            {disabledReason}
          </p>
        ) : null}

        {running ? (
          <div className="mt-4" data-testid="export-progress">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="truncate pr-3" data-testid="export-current-file">
                {state.currentFile || 'Preparing…'}
              </span>
              <span className="shrink-0 font-medium text-ink">{percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e8e0d3]">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
              <span data-testid="export-stats">
                {state.completed} of {state.total} · {state.succeeded} created
                {state.failed ? ` · ${state.failed} failed` : ''}
              </span>
              <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={onCancel}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {!running && state.status === 'done' && state.total > 0 ? (
          <div className="mt-4" data-testid="export-done">
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {state.succeeded === state.total
                ? state.total === 1
                  ? 'Your photo is ready.'
                  : `All ${state.total} photos are ready.`
                : `${state.succeeded} of ${state.total} photos are ready.`}
            </p>
            <ul className="mt-3 space-y-2">
              {parts.map((part, index) => (
                <li
                  key={part.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{part.name}</span>
                    <span className="block text-[11px] text-muted">
                      {part.count} photo{part.count === 1 ? '' : 's'} · {formatBytes(part.bytes)}
                    </span>
                  </span>
                  <a
                    href={part.url}
                    download={part.name}
                    data-testid={`zip-link-${index + 1}`}
                    className="btn px-3 py-1.5 text-xs"
                  >
                    Download
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              On phones, download each ZIP separately if the browser blocks multiple files.
            </p>
          </div>
        ) : null}

        {state.status === 'canceled' ? (
          <p className="mt-4 rounded-lg border border-line bg-paper px-3 py-2 text-sm text-muted">
            Export canceled. Any finished ZIP files above are still available.
          </p>
        ) : null}

        {state.failures.length > 0 ? (
          <div className="mt-4" data-testid="export-failures">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-red-700">
              Could not create {state.failures.length} photo{state.failures.length === 1 ? '' : 's'}
            </p>
            <ul className="mt-2 space-y-1">
              {state.failures.map((failure) => (
                <li key={failure.fileName} className="text-xs leading-relaxed text-red-700">
                  <span className="font-medium">{failure.fileName}</span> — {failure.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="mt-4 border-t border-line/70 pt-3 text-[11px] leading-relaxed text-muted">
          Every export is checked before it is packed: the date is re-read, orientation is
          reset, and GPS and camera details are left out.
        </p>
      </div>
    </section>
  )
}
