import { useEffect, useMemo, useRef, useState } from 'react'
import DropZone from '@/poc/DropZone'
import MetadataPanel from '@/poc/MetadataPanel'
import SettingsPanel from '@/poc/SettingsPanel'
import VerificationPanel from '@/poc/VerificationPanel'
import type { LoadedPhoto } from '@/poc/types'
import { buildExportFileName, checkFile } from '@/utils/fileRules'
import { stripJpegExif, stripPngExif } from '@/utils/imageBytes'
import { buildExifDateTime, isValidDateInput } from '@/utils/exifDate'
import { readPhotoMetadata } from '@/features/exif/readMetadata'
import { buildDateNotices, resolveStampContent, type StampSettings } from '@/features/stamp/content'
import { renderStampedPhoto } from '@/features/render/renderStamp'
import {
  exportStampedJpeg,
  verifyExportedJpeg,
  type DateWriteMode,
  type VerificationReport,
} from '@/features/export/exportJpeg'
import { buildZipFileName, createPhotoZip } from '@/features/export/zipExport'

const DEFAULT_SETTINGS: StampSettings = {
  template: 'minimal-white',
  showDate: true,
  showTime: false,
  showLocation: false,
  showNote: false,
  jpegQuality: 0.92,
}

async function decodeFile(file: File, kind: 'jpeg' | 'png'): Promise<ImageBitmap> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const cleaned = kind === 'jpeg' ? stripJpegExif(bytes) : stripPngExif(bytes)
  const blob = new Blob([cleaned], { type: kind === 'jpeg' ? 'image/jpeg' : 'image/png' })

  try {
    return await createImageBitmap(blob, { imageOrientation: 'none' })
  } catch (firstError) {
    try {
      // The metadata-free copy has no orientation to auto-apply, so this
      // fallback is safe even on browsers that reject the options object.
      return await createImageBitmap(blob)
    } catch {
      throw firstError
    }
  }
}

function normalizeTimeInput(value: string): string | undefined {
  if (!value) return undefined
  if (/^\d{2}:\d{2}:\d{2}$/.test(value)) return value
  if (/^\d{2}:\d{2}$/.test(value)) return `${value}:00`
  return undefined
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export default function App() {
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null)
  const [loading, setLoading] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [settings, setSettings] = useState<StampSettings>(DEFAULT_SETTINGS)
  const [manualDate, setManualDate] = useState('')
  const [manualTime, setManualTime] = useState('')
  const [locationLabel, setLocationLabel] = useState('')
  const [note, setNote] = useState('')
  const [originalPreview, setOriginalPreview] = useState<string | null>(null)
  const [stampPreview, setStampPreview] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [report, setReport] = useState<VerificationReport | null>(null)
  const [exportWarning, setExportWarning] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [downloadName, setDownloadName] = useState<string>('memorystamp.jpg')
  const [exportedJpeg, setExportedJpeg] = useState<{ blob: Blob; fileName: string } | null>(null)
  const [zipping, setZipping] = useState(false)
  const [zipError, setZipError] = useState<string | null>(null)
  const [zipUrl, setZipUrl] = useState<string | null>(null)
  const [zipName, setZipName] = useState<string>('memorystamp-export.zip')

  const bitmapRef = useRef<ImageBitmap | null>(null)
  const downloadUrlRef = useRef<string | null>(null)
  const zipUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      bitmapRef.current?.close()
      if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current)
      if (zipUrlRef.current) URL.revokeObjectURL(zipUrlRef.current)
    }
  }, [])

  const effective = useMemo(() => {
    if (isValidDateInput(manualDate)) {
      return {
        date: manualDate,
        time: normalizeTimeInput(manualTime),
        origin: 'manual' as const,
      }
    }
    const metadata = photo?.metadata
    if (metadata?.status === 'valid' && metadata.parsedDate) {
      return {
        date: metadata.parsedDate,
        time: metadata.parsedTime,
        origin: 'exif' as const,
      }
    }
    return { date: undefined, time: undefined, origin: 'none' as const }
  }, [manualDate, manualTime, photo])

  const resolved = useMemo(
    () =>
      resolveStampContent(
        {
          effectiveDate: effective.date,
          effectiveTime: effective.time,
          dateOrigin: effective.origin,
          locationLabel,
          customNote: note,
        },
        settings,
      ),
    [effective, locationLabel, note, settings],
  )

  const notices = useMemo(() => {
    if (!photo) return []
    const list = buildDateNotices({
      metadataStatus: photo.metadata.status,
      rawDateTimeOriginal: photo.metadata.rawDateTimeOriginal,
      hasExifTime: photo.metadata.hasTime,
      manualDate: isValidDateInput(manualDate) ? manualDate : undefined,
      manualTime,
      showDate: settings.showDate,
    })
    if (settings.showTime && !effective.time) {
      list.push({
        level: 'warning',
        message:
          'The time field is enabled, but no trusted time exists for this photo. It is not rendered and no time will be invented.',
      })
    }
    if (settings.showLocation && !locationLabel.trim()) {
      list.push({
        level: 'info',
        message: 'The location field is enabled but empty, so nothing is displayed for it.',
      })
    }
    return list
  }, [photo, settings, manualDate, manualTime, effective.time, locationLabel])

  function resetZipState() {
    setZipUrl(null)
    setZipError(null)
    setZipping(false)
    setExportedJpeg(null)
    if (zipUrlRef.current) {
      URL.revokeObjectURL(zipUrlRef.current)
      zipUrlRef.current = null
    }
  }

  function handleClear() {
    bitmapRef.current?.close()
    bitmapRef.current = null
    setPhoto(null)
    setReport(null)
    setExportWarning(null)
    setExportError(null)
    setImportError(null)
    setPreviewError(null)
    setDownloadUrl(null)
    resetZipState()
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current)
      downloadUrlRef.current = null
    }
  }

  async function handleFile(file: File) {
    setImportError(null)
    setExportError(null)
    setReport(null)
    setExportWarning(null)
    setPreviewError(null)
    resetZipState()

    const check = checkFile(file)
    if (!check.ok) {
      setImportError(check.message)
      return
    }

    setLoading(true)
    const previous = photo
    try {
      const [metadata, bitmap] = await Promise.all([readPhotoMetadata(file), decodeFile(file, check.kind)])
      const loaded: LoadedPhoto = {
        file,
        fileName: file.name,
        mimeType: file.type || `image/${check.kind}`,
        size: file.size,
        bitmap,
        decodedWidth: bitmap.width,
        decodedHeight: bitmap.height,
        orientation: metadata.orientation,
        metadata,
      }
      setPhoto(loaded)
      bitmapRef.current = bitmap
      previous?.bitmap.close()
      setManualDate('')
      setManualTime('')
      setLocationLabel('')
      setNote('')
      setDownloadUrl(null)
      if (downloadUrlRef.current) {
        URL.revokeObjectURL(downloadUrlRef.current)
        downloadUrlRef.current = null
      }
    } catch (error) {
      setImportError(
        `This file could not be decoded as a JPEG/PNG image. It may be corrupted or use an unsupported codec. (${errorMessage(
          error,
        )})`,
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!photo) {
      setOriginalPreview(null)
      setStampPreview(null)
      return
    }
    const timer = window.setTimeout(() => {
      try {
        const original = renderStampedPhoto({
          bitmap: photo.bitmap,
          orientation: photo.orientation,
          groups: [],
          template: settings.template,
          maxWidth: 1200,
        })
        setOriginalPreview(original.canvas.toDataURL('image/jpeg', 0.9))

        const stamped = renderStampedPhoto({
          bitmap: photo.bitmap,
          orientation: photo.orientation,
          groups: resolved.groups,
          template: settings.template,
          maxWidth: 1400,
        })
        setStampPreview(stamped.canvas.toDataURL('image/jpeg', 0.92))
        setPreviewError(null)
      } catch (error) {
        setPreviewError(errorMessage(error))
      }
    }, 120)
    return () => window.clearTimeout(timer)
  }, [photo, settings, resolved.groups])

  const dateBlocked = Boolean(photo) && settings.showDate && !effective.date
  const exportDisabledReason = !photo
    ? 'Choose a photo before exporting.'
    : dateBlocked
      ? 'The date field is on but no trusted date exists. Enter a date or turn the date field off.'
      : exporting
        ? 'Export in progress…'
        : null

  async function handleExport() {
    if (!photo || (settings.showDate && !effective.date)) return
    setExporting(true)
    setReport(null)
    setExportWarning(null)
    setExportError(null)

    try {
      const rendered = renderStampedPhoto({
        bitmap: photo.bitmap,
        orientation: photo.orientation,
        groups: resolved.groups,
        template: settings.template,
      })

      const dateMode: DateWriteMode = effective.date ? (effective.time ? 'full' : 'date-only') : 'none'
      const expectedExifDateTime =
        dateMode === 'full' && effective.date ? buildExifDateTime(effective.date, effective.time) : null
      if (dateMode === 'full' && !expectedExifDateTime) {
        throw new Error('The selected date/time could not be formatted as a valid EXIF value.')
      }

      const result = await exportStampedJpeg(rendered.canvas, settings.jpegQuality, {
        dateMode,
        expectedExifDateTime,
      })
      setExportWarning(result.warning ?? null)

      resetZipState()
      const name = buildExportFileName(photo.fileName)
      setExportedJpeg({ blob: result.blob, fileName: name })

      if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current)
      const url = URL.createObjectURL(result.blob)
      downloadUrlRef.current = url
      setDownloadUrl(url)
      setDownloadName(name)

      const link = document.createElement('a')
      link.href = url
      link.download = name
      document.body.appendChild(link)
      link.click()
      link.remove()

      const verified = await verifyExportedJpeg(result.blob, {
        width: rendered.outputWidth,
        height: rendered.outputHeight,
        dateMode,
        expectedExifDateTime,
        sourceHadOffset: photo.metadata.rawOffsetTimeOriginal,
      })
      setReport(verified)
    } catch (error) {
      setExportError(errorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  async function handleZip() {
    if (!exportedJpeg) return
    setZipping(true)
    setZipError(null)

    try {
      const zipBlob = await createPhotoZip(exportedJpeg.blob, exportedJpeg.fileName)
      const name = buildZipFileName(effective.date)

      if (zipUrlRef.current) URL.revokeObjectURL(zipUrlRef.current)
      const url = URL.createObjectURL(zipBlob)
      zipUrlRef.current = url
      setZipUrl(url)
      setZipName(name)

      const link = document.createElement('a')
      link.href = url
      link.download = name
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (error) {
      setZipError(errorMessage(error))
    } finally {
      setZipping(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-serif text-sm text-paper">
              M
            </span>
            <span className="font-serif text-xl tracking-tight">MemoryStamp</span>
            <span className="chip border-line bg-white text-muted">Phase 1 PoC</span>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Feasibility test for one photo: read raw EXIF, display the correct orientation, add a bar below the photo,
            export JPEG, then re-read the exported file to verify size, date, orientation and GPS removal.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-ink">Private by construction</p>
          <p>No uploads · no account · no analytics</p>
          <p>Photos stay in this tab's memory.</p>
        </div>
      </header>

      {!photo ? (
        <div className="space-y-6">
          <DropZone onFile={handleFile} disabled={loading} error={importError} />
          {loading ? <p className="text-center text-sm text-muted">Reading EXIF and decoding the photo…</p> : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card p-4">
              <h2 className="text-sm font-semibold">Validated in this build</h2>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
                <li>JPEG/PNG import from the original File</li>
                <li>Raw DateTimeOriginal without timezone shifting</li>
                <li>EXIF orientation 1–8 applied once</li>
                <li>Bar below the photo, never over it</li>
                <li>JPEG export with a fresh minimal EXIF block</li>
                <li>GPS and camera metadata removed and re-checked</li>
              </ul>
            </div>
            <div className="card p-4">
              <h2 className="text-sm font-semibold">Deliberately not enabled</h2>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
                <li>HEIC/HEIF decoding (Phase 2)</li>
                <li>Batch, ZIP and 100-photo runs (Phase 3)</li>
                <li>Baby age calculation (Phase 5)</li>
                <li>Production pages, SEO and deployment (Phase 4+)</li>
              </ul>
            </div>
            <div className="card p-4">
              <h2 className="text-sm font-semibold">How to test</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
                <li>Choose a JPEG with a date (and optionally GPS).</li>
                <li>Compare both previews; check the EXIF panel.</li>
                <li>Export, then read the verification results.</li>
                <li>Open the downloaded file and confirm its properties.</li>
              </ol>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)]">
          <div className="space-y-5">
            <section className="card p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg">Preview</h2>
                  <p className="text-xs text-muted">
                    {photo.fileName} · preview is downscaled, export uses original pixels
                  </p>
                </div>
                <button type="button" className="btn" onClick={handleClear}>
                  Clear
                </button>
              </div>

              {previewError ? (
                <p role="alert" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {previewError}
                </p>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <figure>
                  <figcaption className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Original · orientation applied
                  </figcaption>
                  <div className="flex min-h-[160px] items-center justify-center rounded-xl border border-line bg-[#efece5] p-2">
                    {originalPreview ? (
                      <img
                        src={originalPreview}
                        alt="Original photo with orientation applied"
                        data-testid="original-preview"
                        className="max-h-[440px] w-auto max-w-full"
                      />
                    ) : (
                      <span className="text-xs text-muted">Rendering…</span>
                    )}
                  </div>
                </figure>
                <figure>
                  <figcaption className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    With bottom stamp bar
                  </figcaption>
                  <div className="flex min-h-[160px] items-center justify-center rounded-xl border border-line bg-[#efece5] p-2">
                    {stampPreview ? (
                      <img
                        src={stampPreview}
                        alt="Photo with the generated bottom stamp bar"
                        data-testid="stamped-preview"
                        className="max-h-[440px] w-auto max-w-full"
                      />
                    ) : (
                      <span className="text-xs text-muted">Rendering…</span>
                    )}
                  </div>
                </figure>
              </div>

              <div className="mt-4">
                <DropZone onFile={handleFile} disabled={loading} compact error={importError} />
              </div>
            </section>

            {notices.length > 0 ? (
              <section className="space-y-2">
                {notices.map((notice, index) => (
                  <p
                    key={`${notice.message}-${index}`}
                    className={`rounded-lg border px-3 py-2 text-sm ${
                      notice.level === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-line bg-white/70 text-muted'
                    }`}
                  >
                    {notice.message}
                  </p>
                ))}
              </section>
            ) : null}

            <section className="card p-4 sm:p-5">
              <h2 className="font-serif text-lg">Export</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                Output: {buildExportFileName(photo.fileName)} · JPEG quality {settings.jpegQuality.toFixed(2)} · bar
                added below the photo at full resolution.
              </p>
              <button
                type="button"
                className="btn-primary mt-3 w-full"
                data-testid="export-button"
                onClick={handleExport}
                disabled={Boolean(exportDisabledReason)}
              >
                {exporting ? 'Exporting…' : 'Export JPEG and verify'}
              </button>
              {exportDisabledReason ? (
                <p className="mt-2 text-xs text-amber-700">{exportDisabledReason}</p>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  The file is produced locally. Verification runs against the downloaded bytes.
                </p>
              )}
              {downloadUrl ? (
                <a
                  href={downloadUrl}
                  download={downloadName}
                  data-testid="download-link"
                  className="mt-3 inline-block text-xs font-semibold text-accent underline underline-offset-2"
                >
                  Download again: {downloadName}
                </a>
              ) : null}

              <div className="mt-4 rounded-lg border border-line bg-paper/70 px-3 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">ZIP download (single photo)</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      Packages the verified JPEG. Compression runs in a Web Worker.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    data-testid="download-zip-button"
                    onClick={handleZip}
                    disabled={!exportedJpeg || zipping}
                  >
                    {zipping ? 'Zipping…' : 'Download ZIP'}
                  </button>
                </div>
                {zipError ? (
                  <p role="alert" className="mt-2 text-xs text-red-700">
                    {zipError}
                  </p>
                ) : null}
                {zipUrl ? (
                  <a
                    href={zipUrl}
                    download={zipName}
                    data-testid="download-zip-link"
                    className="mt-2 inline-block text-xs font-semibold text-accent underline underline-offset-2"
                  >
                    Download ZIP again: {zipName}
                  </a>
                ) : null}
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  This is a single-photo ZIP. Batch packaging and month grouping are Phase 3 and are not claimed here.
                </p>
              </div>
            </section>

            <VerificationPanel report={report} warning={exportWarning} error={exportError} busy={exporting} />
          </div>

          <div className="space-y-5">
            <MetadataPanel photo={photo} />
            <SettingsPanel
              settings={settings}
              onChange={(patch) => setSettings((current) => ({ ...current, ...patch }))}
              manualDate={manualDate}
              manualTime={manualTime}
              onManualDate={(value) => {
                setManualDate(value)
                if (!value) setManualTime('')
              }}
              onManualTime={setManualTime}
              onClearManual={() => {
                setManualDate('')
                setManualTime('')
              }}
              hasExifDate={photo.metadata.status === 'valid'}
              hasEffectiveTime={Boolean(effective.time)}
              locationLabel={locationLabel}
              note={note}
              onLocationLabel={setLocationLabel}
              onNote={setNote}
            />
          </div>
        </div>
      )}

      <footer className="mt-10 border-t border-line pt-4 text-xs leading-relaxed text-muted">
        <p>
          Phase 1 feasibility PoC — not the production site. Known gaps: HEIC/HEIF, Safari and mobile real-device
          checks, batch/ZIP, and 100-photo memory tests are not validated here.
        </p>
        <p className="mt-1">
          No photo bytes, EXIF, GPS or filenames are sent to a server. All rendering happens with the Canvas API in
          this browser.
        </p>
      </footer>
    </div>
  )
}
