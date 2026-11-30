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
          '时间字段已开启，但这张照片没有可信时间。水印不会渲染时间，也不会编造时间。',
      })
    }
    if (settings.showLocation && !locationLabel.trim()) {
      list.push({
        level: 'info',
        message: '地点字段已开启但内容为空，因此不会显示地点。',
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
        `这个文件无法按 JPEG/PNG 解码，可能已损坏或使用了不支持的编码格式。（${errorMessage(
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
    ? '请先选择一张照片再导出。'
    : dateBlocked
      ? '日期字段已开启，但没有可信日期。请输入日期，或关闭日期字段。'
      : exporting
        ? '正在导出…'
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
        throw new Error('所选日期/时间无法格式化为有效的 EXIF 值。')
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
            <span className="chip border-line bg-white text-muted">阶段 1 验证版</span>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            单张照片可行性验证：读取原始 EXIF、按正确方向显示、在照片下方添加信息条、导出 JPEG，
            再回读导出文件校验尺寸、日期、方向和 GPS 移除情况。
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-ink">隐私由架构保证</p>
          <p>不上传 · 无账号 · 无统计</p>
          <p>照片只保留在当前标签页内存中。</p>
        </div>
      </header>

      {!photo ? (
        <div className="space-y-6">
          <DropZone onFile={handleFile} disabled={loading} error={importError} />
          {loading ? <p className="text-center text-sm text-muted">正在读取 EXIF 并解码照片…</p> : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card p-4">
              <h2 className="text-sm font-semibold">本版本已验证</h2>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
                <li>从原始 File 导入 JPEG/PNG</li>
                <li>读取原始 DateTimeOriginal，不做时区偏移</li>
                <li>EXIF 方向 1–8 只应用一次</li>
                <li>信息条位于照片下方，绝不覆盖照片</li>
                <li>导出 JPEG 并写入全新的精简 EXIF</li>
                <li>移除 GPS 与相机元数据并再次校验</li>
              </ul>
            </div>
            <div className="card p-4">
              <h2 className="text-sm font-semibold">有意未启用</h2>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
                <li>HEIC/HEIF 解码（阶段 2）</li>
                <li>批量、ZIP 与 100 张处理（阶段 3）</li>
                <li>宝宝年龄计算（阶段 5）</li>
                <li>正式页面、SEO 与部署（阶段 4+）</li>
              </ul>
            </div>
            <div className="card p-4">
              <h2 className="text-sm font-semibold">如何测试</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
                <li>选择一张带日期的 JPEG（可选带 GPS）。</li>
                <li>对比两种预览，并查看 EXIF 面板。</li>
                <li>导出后查看校验结果。</li>
                <li>打开下载的文件并确认其属性。</li>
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
                  <h2 className="font-serif text-lg">预览</h2>
                  <p className="text-xs text-muted">
                    {photo.fileName} · 预览已缩小，导出仍使用原始像素
                  </p>
                </div>
                <button type="button" className="btn" onClick={handleClear}>
                  清除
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
                    原图 · 已应用方向
                  </figcaption>
                  <div className="flex min-h-[160px] items-center justify-center rounded-xl border border-line bg-[#efece5] p-2">
                    {originalPreview ? (
                      <img
                        src={originalPreview}
                        alt="已应用方向的原始照片"
                        data-testid="original-preview"
                        className="max-h-[440px] w-auto max-w-full"
                      />
                    ) : (
                      <span className="text-xs text-muted">渲染中…</span>
                    )}
                  </div>
                </figure>
                <figure>
                  <figcaption className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    带底部信息条
                  </figcaption>
                  <div className="flex min-h-[160px] items-center justify-center rounded-xl border border-line bg-[#efece5] p-2">
                    {stampPreview ? (
                      <img
                        src={stampPreview}
                        alt="已生成底部信息条的照片"
                        data-testid="stamped-preview"
                        className="max-h-[440px] w-auto max-w-full"
                      />
                    ) : (
                      <span className="text-xs text-muted">渲染中…</span>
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
              <h2 className="font-serif text-lg">导出</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                输出：{buildExportFileName(photo.fileName)} · JPEG 质量 {settings.jpegQuality.toFixed(2)} ·
                按原始分辨率在照片下方添加信息条。
              </p>
              <button
                type="button"
                className="btn-primary mt-3 w-full"
                data-testid="export-button"
                onClick={handleExport}
                disabled={Boolean(exportDisabledReason)}
              >
                {exporting ? '正在导出…' : '导出 JPEG 并校验'}
              </button>
              {exportDisabledReason ? (
                <p className="mt-2 text-xs text-amber-700">{exportDisabledReason}</p>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  文件在本地生成，校验针对实际下载的字节运行。
                </p>
              )}
              {downloadUrl ? (
                <a
                  href={downloadUrl}
                  download={downloadName}
                  data-testid="download-link"
                  className="mt-3 inline-block text-xs font-semibold text-accent underline underline-offset-2"
                >
                  再次下载：{downloadName}
                </a>
              ) : null}

              <div className="mt-4 rounded-lg border border-line bg-paper/70 px-3 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">下载 ZIP（单张照片）</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      打包已校验的 JPEG，压缩在 Web Worker 中运行。
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    data-testid="download-zip-button"
                    onClick={handleZip}
                    disabled={!exportedJpeg || zipping}
                  >
                    {zipping ? '正在压缩…' : '下载 ZIP'}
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
                    再次下载 ZIP：{zipName}
                  </a>
                ) : null}
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  这是单张照片 ZIP。批量打包与按月份分组属于阶段 3，本版本不作承诺。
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
          MemoryStamp 阶段 1 可行性验证版 — 不是正式站点。已知缺口：HEIC/HEIF、Safari 与移动端实机检查、
          批量/ZIP、100 张照片的内存测试均未在此验证。
        </p>
        <p className="mt-1">
          照片字节、EXIF、GPS 与文件名都不会发送到服务器。所有渲染都在当前浏览器中通过 Canvas API 完成。
        </p>
      </footer>
    </div>
  )
}
