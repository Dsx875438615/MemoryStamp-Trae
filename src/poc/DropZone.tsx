import { useRef, useState } from 'react'

interface DropZoneProps {
  onFile: (file: File) => void
  disabled?: boolean
  compact?: boolean
  error?: string | null
}

export default function DropZone({ onFile, disabled, compact, error }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const pick = () => {
    if (!disabled) inputRef.current?.click()
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose or drop a photo"
        onClick={pick}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            pick()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (disabled) return
          const file = event.dataTransfer.files?.[0]
          if (file) onFile(file)
        }}
        className={
          compact
            ? `flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-2.5 text-sm transition ${
                dragging ? 'border-accent bg-accent/5' : 'border-line bg-white/60 hover:border-accent/60'
              } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`
            : `flex min-h-[260px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
                dragging
                  ? 'border-accent bg-accent/[0.06]'
                  : 'border-line bg-white/50 hover:border-accent/60 hover:bg-white/70'
              } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`
        }
      >
        <input
          ref={inputRef}
          type="file"
          data-testid="file-input"
          accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif"
          className="hidden"
          disabled={disabled}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onFile(file)
            event.target.value = ''
          }}
        />
        {compact ? (
          <>
            <span className="text-muted">Drop or choose another JPG/PNG</span>
            <span className="rounded-md border border-line bg-white px-3 py-1 text-xs font-semibold">Choose file</span>
          </>
        ) : (
          <>
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-white text-2xl">
              +
            </span>
            <span className="text-base font-semibold">Drop a photo here, or click to choose</span>
            <span className="max-w-sm text-sm leading-relaxed text-muted">
              JPEG and PNG are fully supported in this Phase 1 build. HEIC/HEIF is deferred to Phase 2 and is
              reported honestly instead of being faked.
            </span>
            <span className="chip border-line bg-white/80 text-muted">Processed locally in your browser</span>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}
