import { useTranslation } from 'react-i18next'
import type { ExportState } from '@/app/types'
import type { GeoBatchState } from '@/features/geo/types'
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
  geoBatch: GeoBatchState
  detectablePhotos: number
  applicableSuggestions: number
  onDetectAll: () => void
  onCancelDetection: () => void
  onApplySuggestions: () => void
  currentFileName?: string
  currentDisabledReason: string | null
  onExportCurrent: () => void
  onContinue: () => void
  onNewTask: () => void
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
  geoBatch,
  detectablePhotos,
  applicableSuggestions,
  onDetectAll,
  onCancelDetection,
  onApplySuggestions,
  currentDisabledReason,
  onExportCurrent,
  onContinue,
  onNewTask,
}: ExportPanelProps) {
  const { t } = useTranslation()
  const running = state.status === 'running'
  const percent = state.total > 0 ? Math.round((state.completed / state.total) * 100) : 0
  const parts = state.parts
  const geoBusy = geoBatch.status === 'loading' || geoBatch.status === 'running'

  return (
    <section className="card overflow-hidden" aria-labelledby="export-heading">
      <div className="border-b border-line/70 bg-[#fbf8f2] px-5 py-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="export-heading" className="font-serif text-xl">{t('export.title')}</h2>
            <p className="mt-1 text-xs text-muted" data-testid="export-summary">
              {t(selectedCount > 1 ? 'export.summary' : 'export.summarySingle', { selected: selectedCount, total: totalCount })}
            </p>
          </div>
          {missingDates > 0 ? (
            <span className="chip border-amber-200 bg-amber-50 text-amber-800" data-testid="needs-date-count">
              {t('export.needDate', { count: missingDates })}
            </span>
          ) : null}
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="quality" className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            {t('export.jpegQuality')}
          </label>
          <span className="text-xs font-medium text-ink" data-testid="quality-value">{quality.toFixed(2)}</span>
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
        <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('export.qualityHint')}</p>

        {detectablePhotos > 0 ? (
          <div className="mt-4 rounded-xl border border-line/70 bg-paper/40 p-3" data-testid="geo-batch">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('export.locationSuggestions')}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink" data-testid="geo-batch-summary">
              {geoBatch.status === 'error'
                ? t('export.geoError')
                : geoBatch.status === 'loading'
                  ? t('export.geoLoading')
                  : geoBatch.status === 'running'
                    ? t('export.geoRunning', { done: geoBatch.done, total: geoBatch.total })
                    : geoBatch.status === 'done'
                      ? t('export.geoDone', { suggested: geoBatch.suggested, total: geoBatch.total })
                      : t('export.geoAvailable', { count: detectablePhotos })}
            </p>
            {geoBatch.status === 'running' || geoBatch.status === 'done' ? (
              <p className="mt-1 text-[11px] leading-relaxed text-muted" data-testid="geo-batch-breakdown">
                {t('export.geoSuggested', { count: geoBatch.suggested })}
                {geoBatch.needsConfirmation ? ` · ${t('export.geoNeedReview', { count: geoBatch.needsConfirmation })}` : ''}
                {geoBatch.noMatch ? ` · ${t('export.geoNoCity', { count: geoBatch.noMatch })}` : ''}
                {geoBatch.failed ? ` · ${t('export.geoFailed', { count: geoBatch.failed })}` : ''}
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn text-xs"
                data-testid="geo-detect-all"
                disabled={geoBusy || running}
                onClick={onDetectAll}
              >
                {geoBatch.status === 'done' ? t('export.detectAgain') : t('export.detectPlaces')}
              </button>
              {geoBusy ? (
                <button type="button" className="btn text-xs text-muted" onClick={onCancelDetection}>
                  {t('export.cancel')}
                </button>
              ) : null}
              <button
                type="button"
                className="btn text-xs"
                data-testid="geo-apply-suggestions"
                disabled={applicableSuggestions === 0 || geoBusy || running}
                onClick={onApplySuggestions}
              >
                {t('export.applySuggestions', { count: applicableSuggestions })}
              </button>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('export.applyHint')}</p>
          </div>
        ) : null}

        {totalCount > 1 ? (
          <>
            <button
              type="button"
              className="btn mt-4 w-full justify-center py-2.5 text-sm"
              data-testid="create-current"
              onClick={onExportCurrent}
              disabled={Boolean(currentDisabledReason) || running}
            >
              {t('export.currentJpeg')}
            </button>
            {currentDisabledReason && !running ? (
              <p className="mt-1 text-[11px] leading-relaxed text-amber-800" data-testid="current-disabled-reason">
                {currentDisabledReason}
              </p>
            ) : null}
            <button
              type="button"
              className="btn-accent mt-3 w-full justify-center py-3 text-base"
              data-testid="create-button"
              onClick={onCreate}
              disabled={Boolean(disabledReason) || running}
            >
              {running
                ? t('export.createRunning', { completed: state.completed, total: state.total })
                : t('export.createZip', { count: selectedCount })}
            </button>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('export.currentHint')}</p>
            {disabledReason && !running ? (
              <p className="mt-2 text-xs leading-relaxed text-amber-800" data-testid="export-disabled-reason">
                {disabledReason}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn-accent mt-4 w-full justify-center py-3 text-base"
              data-testid="create-button"
              onClick={onCreate}
              disabled={Boolean(disabledReason) || running}
            >
              {running
                ? t('export.createRunning', { completed: state.completed, total: state.total })
                : t('export.createOne')}
            </button>
            {disabledReason && !running ? (
              <p className="mt-2 text-xs leading-relaxed text-amber-800" data-testid="export-disabled-reason">
                {disabledReason}
              </p>
            ) : null}
          </>
        )}

        {running ? (
          <div className="mt-4" data-testid="export-progress">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="truncate pr-3" data-testid="export-current-file">
                {state.currentFile || t('export.preparing')}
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
                {t('export.exportedOf', { completed: state.completed, total: state.total, succeeded: state.succeeded })}
                {state.failed ? ` · ${t('export.failedOf', { count: state.failed })}` : ''}
              </span>
              <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={onCancel}>
                {t('export.cancel')}
              </button>
            </div>
          </div>
        ) : null}

        {!running && (state.status === 'done' || state.status === 'canceled') && state.total > 0 ? (
          <div className="mt-4 scroll-mt-28" id="export-results" data-testid="export-done" role="status">
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {state.succeeded === state.total
                ? state.total === 1
                  ? t('export.allReady_one')
                  : t('export.allReady_other', { count: state.total })
                : t('export.partialReady', { succeeded: state.succeeded, total: state.total })}
            </p>
            <ul className="mt-3 space-y-2">
              {state.files.map((file, index) => (
                <li
                  key={`file-${file.name}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{file.name}</span>
                    <span className="block text-[11px] text-muted">
                      {t('app.photoCount', { count: 1 })} · {formatBytes(file.bytes)}
                    </span>
                  </span>
                  <a
                    href={file.url}
                    download={file.name}
                    data-testid={`photo-link-${index + 1}`}
                    className="btn px-3 py-1.5 text-xs"
                  >
                    {t('export.download')}
                  </a>
                </li>
              ))}
              {parts.map((part, index) => (
                <li
                  key={`zip-${part.name}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{part.name}</span>
                    <span className="block text-[11px] text-muted">
                      {t('app.photoCount', { count: part.count })} · {formatBytes(part.bytes)}
                    </span>
                  </span>
                  <a
                    href={part.url}
                    download={part.name}
                    data-testid={`zip-link-${index + 1}`}
                    className="btn px-3 py-1.5 text-xs"
                  >
                    {t('export.download')}
                  </a>
                </li>
              ))}
            </ul>
            {parts.length > 1 && <p className="mt-2 text-[11px] leading-relaxed text-muted">{t('export.phoneDownloadHint')}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn text-xs" data-testid="export-continue" onClick={onContinue}>
                {t('export.continueEditing')}
              </button>
              <button
                type="button"
                className="btn text-xs text-muted"
                data-testid="export-new-task"
                onClick={onNewTask}
              >
                {t('export.newTask')}
              </button>
            </div>
          </div>
        ) : null}

        {state.status === 'canceled' ? (
          <p className="mt-4 rounded-lg border border-line bg-paper px-3 py-2 text-sm text-muted">{t('export.canceled')}</p>
        ) : null}

        {state.failures.length > 0 ? (
          <div className="mt-4" data-testid="export-failures">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-red-700">
              {t('export.couldNotCreate', { count: state.failures.length })}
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
          {t('export.checkNote')}
        </p>
      </div>
    </section>
  )
}
