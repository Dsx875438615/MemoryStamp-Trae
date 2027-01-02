import { useTranslation } from 'react-i18next'
import type { PhotoRecord } from '@/app/types'

interface PhotoStripProps {
  photos: PhotoRecord[]
  currentId: string | null
  showDate: boolean
  onSelect: (id: string) => void
  onToggle: (id: string) => void
  /** strip = horizontal row on small screens; rail = vertical list on wide screens. */
  variant?: 'strip' | 'rail'
}

export default function PhotoStrip({
  photos,
  currentId,
  showDate,
  onSelect,
  onToggle,
  variant = 'strip',
}: PhotoStripProps) {
  const { t } = useTranslation()
  const rail = variant === 'rail'

  return (
    <div className="relative min-w-0 max-w-full">
      <div
        className={
          rail
            ? 'flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] xl:max-h-[560px] xl:flex-col xl:overflow-y-auto xl:overflow-x-hidden'
            : 'flex snap-x gap-2.5 overflow-x-auto pb-2 [scrollbar-width:thin]'
        }
      >
        {photos.map((photo, index) => {
          const active = photo.id === currentId
          const needsDate = showDate && !photo.editedDate && !photo.metadata.parsedDate
          const border = active
            ? 'border-accent shadow-md'
            : 'border-transparent hover:border-line'
          const thumbTestId = rail ? `rail-thumb-${index}` : `thumb-${index}`
          const selectTestId = rail ? `rail-select-${index}` : `select-${index}`
          const selectLabel = photo.selectedForExport
            ? t('photoStrip.excludeExport')
            : t('photoStrip.includeExport')

          return (
            <div
              key={photo.id}
              className={`group relative shrink-0 overflow-hidden rounded-xl border-2 bg-white transition ${border} ${
                rail ? 'xl:w-full' : 'snap-start'
              }`}
            >
              {rail ? (
                <div className="flex min-w-[150px] items-center gap-2 p-1.5 xl:min-w-0">
                  <button
                    type="button"
                    data-testid={thumbTestId}
                    onClick={() => onSelect(photo.id)}
                    aria-label={`Preview ${photo.fileName}`}
                    aria-pressed={active}
                    className="block shrink-0"
                  >
                    <img
                      src={photo.thumbnailUrl}
                      alt=""
                      className="h-14 w-14 rounded-md object-cover"
                      loading="lazy"
                      draggable={false}
                    />
                  </button>
                  <div className="hidden min-w-0 flex-1 xl:block">
                    <p className="truncate text-[11px] font-medium text-ink" title={photo.fileName}>
                      {photo.fileName}
                    </p>
                    <p className="text-[10px] text-muted">
                      {needsDate ? t('photoStrip.needsDate') : photo.editedDate || photo.metadata.parsedDate || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={selectLabel}
                    aria-pressed={photo.selectedForExport}
                    data-testid={selectTestId}
                    onClick={() => onToggle(photo.id)}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold transition ${
                      photo.selectedForExport
                        ? 'border-accent bg-accent text-white'
                        : 'border-line bg-paper text-transparent hover:border-accent/60'
                    }`}
                  >
                    ✓
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="block"
                    data-testid={thumbTestId}
                    onClick={() => onSelect(photo.id)}
                    aria-label={`Preview ${photo.fileName}`}
                    aria-pressed={active}
                  >
                    <img
                      src={photo.thumbnailUrl}
                      alt=""
                      className="h-[78px] w-[78px] object-cover"
                      loading="lazy"
                      draggable={false}
                    />
                  </button>
                  <button
                    type="button"
                    aria-label={selectLabel}
                    aria-pressed={photo.selectedForExport}
                    data-testid={selectTestId}
                    onClick={() => onToggle(photo.id)}
                    className={`absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-md border text-[11px] font-bold transition ${
                      photo.selectedForExport
                        ? 'border-accent bg-accent text-white'
                        : 'border-white/80 bg-black/25 text-transparent hover:bg-black/40'
                    }`}
                  >
                    ✓
                  </button>
                  {needsDate ? (
                    <span className="absolute inset-x-1 bottom-1 rounded bg-amber-100/95 px-1 py-0.5 text-center text-[9px] font-semibold text-amber-800">
                      {t('photoStrip.needsDate')}
                    </span>
                  ) : null}
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
