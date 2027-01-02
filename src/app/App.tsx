import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import HowItWorks from '@/pages/HowItWorks'
import Privacy from '@/pages/Privacy'
import Credits from '@/pages/Credits'
import NotFound from '@/pages/NotFound'
import SiteHeader from '@/app/components/SiteHeader'
import SiteFooter from '@/app/components/SiteFooter'
import Hero from '@/app/components/Hero'
import ExampleGallery from '@/app/components/ExampleGallery'
import { ClosingCall, HowStrip, PrivacyBand } from '@/app/components/MarketingSections'
import PhotoStrip from '@/app/components/PhotoStrip'
import EditorPanel from '@/app/components/EditorPanel'
import ExportPanel from '@/app/components/ExportPanel'
import SceneStrip from '@/app/components/SceneStrip'
import type {
  ExportFailure,
  ExportFile,
  ExportState,
  ImportState,
  PhotoKind,
  PhotoRecord,
  ZipPart,
} from '@/app/types'
import { planImport } from '@/features/import/importPlan'
import { sortPhotos, type PhotoSortMode } from '@/features/import/sortPhotos'
import { createThumbnailUrl } from '@/features/import/thumbnail'
import { readHeicPhotoMetadata, readPhotoMetadata } from '@/features/exif/readMetadata'
import { decodeHeicBytes } from '@/features/heic/decodeHeic'
import { decodeRasterFile } from '@/features/decode/decodeRaster'
import { getOrientationTransform } from '@/features/render/orientation'
import { renderStampedPhoto } from '@/features/render/renderStamp'
import { prepareTemplateFonts } from '@/features/render/fontLoader'
import { TEMPLATES } from '@/features/render/templates'
import {
  buildStampNotices,
  filterGroupsForTemplate,
  resolveStampContent,
  type StampNotice,
  type StampSettings,
  type StampSource,
} from '@/features/stamp/content'
import { applyScenePreset, DEFAULT_SCENE, matchScenePreset, type ScenePreset } from '@/features/stamp/presets'
import { loadSamples, type SampleSpec } from '@/features/import/samples'
import { loadPreferences, savePreferences, browserStorage } from '@/features/settings/preferences'
import { exportStampedJpeg, verifyExportedJpeg, type DateWriteMode } from '@/features/export/exportJpeg'
import { createGroupZip } from '@/features/export/zipExport'
import { assignUniqueExportNames, planZipParts } from '@/features/batch/names'
import { defaultConcurrency, runQueue } from '@/features/batch/queue'
import { GeoAbortError, GeoClient } from '@/features/geo/geoClient'
import { effectiveLocation } from '@/features/geo/location-format'
import {
  acceptGeoResult,
  countBatchApplicable,
  isBatchApplicable,
  requestLocation,
  useSuggestion,
} from '@/features/geo/photoLocation'
import type { GeoAvailability, GeoBatchState, PhotoLocation } from '@/features/geo/types'
import { buildExifDateTime, isValidDateInput } from '@/utils/exifDate'
import { canvasToBlob, releaseCanvas } from '@/utils/canvas'

const INITIAL_IMPORT: ImportState = {
  active: false,
  total: 0,
  done: 0,
  currentFile: '',
  failures: [],
}

const INITIAL_EXPORT: ExportState = {
  status: 'idle',
  total: 0,
  completed: 0,
  succeeded: 0,
  failed: 0,
  currentFile: '',
  files: [],
  parts: [],
  failures: [],
}

const INITIAL_GEO_BATCH: GeoBatchState = {
  status: 'idle',
  total: 0,
  done: 0,
  suggested: 0,
  needsConfirmation: 0,
  noMatch: 0,
  failed: 0,
}

let photoCounter = 0

function newPhotoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  photoCounter += 1
  return `photo-${Date.now()}-${photoCounter}`
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function normalizeTimeInput(value: string): string | undefined {
  if (!value) return undefined
  if (/^\d{2}:\d{2}:\d{2}$/.test(value)) return value
  if (/^\d{2}:\d{2}$/.test(value)) return `${value}:00`
  return undefined
}

function effectiveDateOf(photo: PhotoRecord): string | undefined {
  if (isValidDateInput(photo.editedDate)) return photo.editedDate
  return photo.metadata.status === 'valid' ? photo.metadata.parsedDate : undefined
}

function effectiveTimeOf(photo: PhotoRecord): string | undefined {
  if (!effectiveDateOf(photo)) return undefined
  if (isValidDateInput(photo.editedDate)) return normalizeTimeInput(photo.editedTime)
  return photo.metadata.hasTime ? photo.metadata.parsedTime : undefined
}

function sourceOf(photo: PhotoRecord, settings: StampSettings): StampSource {
  const manual = isValidDateInput(photo.editedDate)
  return {
    effectiveDate: effectiveDateOf(photo),
    effectiveTime: effectiveTimeOf(photo),
    dateOrigin: manual ? 'manual' : photo.metadata.status === 'valid' ? 'exif' : 'none',
    locationLabel: effectiveLocation(photo.location, settings.showLocation, settings.locationFormat),
    gps: photo.metadata.gps,
  }
}

async function decodePhoto(photo: PhotoRecord): Promise<{ bitmap: ImageBitmap; orientation: number }> {
  if (photo.kind === 'heic') {
    const bytes = new Uint8Array(await photo.file.arrayBuffer())
    const decoded = await decodeHeicBytes(bytes)
    return { bitmap: decoded.bitmap, orientation: 1 }
  }
  const bitmap = await decodeRasterFile(photo.file, photo.kind === 'png' ? 'png' : 'jpeg')
  return { bitmap, orientation: photo.orientation }
}

async function loadPhotoRecord(file: File, kind: PhotoKind): Promise<PhotoRecord> {
  let metadata
  let bitmap: ImageBitmap
  let decoder: PhotoRecord['decoder']

  if (kind === 'heic') {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const decoded = await decodeHeicBytes(bytes)
    metadata = await readHeicPhotoMetadata(bytes)
    bitmap = decoded.bitmap
    decoder = decoded.decoder
  } else {
    metadata = await readPhotoMetadata(file)
    bitmap = await decodeRasterFile(file, kind)
  }

  const renderOrientation = kind === 'heic' ? 1 : metadata.orientation
  const transform = getOrientationTransform(renderOrientation, bitmap.width, bitmap.height)
  try {
    const thumbnailUrl = await createThumbnailUrl(bitmap, renderOrientation)
    return {
      id: newPhotoId(),
      file,
      fileName: file.name,
      mimeType: file.type || `image/${kind}`,
      size: file.size,
      kind,
      width: transform.outputWidth,
      height: transform.outputHeight,
      rawWidth: bitmap.width,
      rawHeight: bitmap.height,
      orientation: metadata.orientation,
      renderOrientation,
      metadata,
      thumbnailUrl,
      editedDate: '',
      editedTime: '',
      location: { choice: 'unset' },
      selectedForExport: true,
      decoder,
    }
  } finally {
    bitmap.close()
  }
}

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function ImportBanner({
  state,
  onDismiss,
}: {
  state: ImportState
  onDismiss: () => void
}) {
  const { t } = useTranslation()
  const percent = state.total > 0 ? Math.round((state.done / state.total) * 100) : 0
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
      <div className="rounded-xl border border-line bg-white/85 px-4 py-3 shadow-sm">
        {state.active ? (
          <div data-testid="import-progress">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-ink" data-testid="import-current">
                {state.done >= state.total && state.total > 0
                  ? t('app.importFinishing')
                  : state.currentFile
                    ? t('app.importReading', { fileName: state.currentFile })
                    : t('app.importReadingGeneric')}
              </span>
              <span className="shrink-0 text-xs font-medium text-muted">
                {state.done} / {state.total}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e8e0d3]">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-ink">
              {t('app.importFailures', { count: state.failures.length })}
            </p>
            <button type="button" className="text-xs text-muted underline underline-offset-2" onClick={onDismiss}>
              {t('app.dismiss')}
            </button>
          </div>
        )}

        {state.failures.length > 0 ? (
          <ul className="mt-2 space-y-1" data-testid="import-failures">
            {state.failures.map((failure) => (
              <li key={`${failure.fileName}-${failure.message}`} className="text-xs leading-relaxed text-red-700">
                <span className="font-medium">{failure.fileName}</span> — {failure.message}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}

const BASE = import.meta.env.BASE_URL
type SitePage = 'home' | 'how-it-works' | 'privacy' | 'credits' | '404'
const pages = { 'how-it-works': HowItWorks, privacy: Privacy, credits: Credits, '404': NotFound }
export function pageFor(path: string): SitePage {
  if (!path.startsWith(BASE)) return '404'
  const route = path.slice(BASE.length).replace(/\/$/, '')
  if (!route || route === 'index.html') return 'home'
  for (const key of ['how-it-works', 'privacy', 'credits'] as const) {
    if (route === key || route === key + '/index.html') return key
  }
  return '404'
}

export default function App({ initialPage }: { initialPage: SitePage }) {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState<SitePage>(initialPage)
  const showInfo = page !== 'home'
  const InfoPage = page === 'home' ? null : pages[page]
  useEffect(() => {
    const update = () => { setPage(pageFor(window.location.pathname)); window.scrollTo(0, 0) }
    const navigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link || link.target || link.hasAttribute('download')) return
      const url = new URL(link.href)
      if (url.origin !== window.location.origin || !url.pathname.startsWith(BASE) || pageFor(url.pathname) === '404') return
      event.preventDefault()
      if (url.pathname !== window.location.pathname) window.history.pushState({}, '', url.pathname + url.search + url.hash)
      update()
    }
    document.addEventListener('click', navigate)
    window.addEventListener('popstate', update)
    return () => { document.removeEventListener('click', navigate); window.removeEventListener('popstate', update) }
  }, [])
  useEffect(() => {
    document.title = page === 'home' ? 'MemoryStamp' : t(page === '404' ? 'notFound.title' : page === 'how-it-works' ? 'header.howItWorks' : page === 'credits' ? 'footer.dataSources' : 'header.privacy') + ' · MemoryStamp'
  }, [page, t, i18n.language])

  const [photos, setPhotos] = useState<PhotoRecord[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [sortMode, setSortMode] = useState<PhotoSortMode>('import')
  const [pendingPreset, setPendingPreset] = useState<ScenePreset>(DEFAULT_SCENE)
  const [previewOriginal, setPreviewOriginal] = useState(false)
  const [settings, setSettings] = useState<StampSettings>(() => loadPreferences(browserStorage()))
  const [importState, setImportState] = useState<ImportState>(INITIAL_IMPORT)
  const [exportState, setExportState] = useState<ExportState>(INITIAL_EXPORT)
  const [previewImage, setPreviewImage] = useState<{ id: string; url: string; width: number; height: number } | null>(null)
  const [originalImage, setOriginalImage] = useState<{ id: string; url: string } | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewFrame, setPreviewFrame] = useState(0)
  const [geoAvailability, setGeoAvailability] = useState<GeoAvailability>('off')
  const [geoBatch, setGeoBatch] = useState<GeoBatchState>(INITIAL_GEO_BATCH)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const photosRef = useRef<PhotoRecord[]>([])
  const previewBitmapRef = useRef<ImageBitmap | null>(null)
  const decodedPhotoIdRef = useRef<string | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const originalUrlRef = useRef<string | null>(null)
  const exportSnapshotRef = useRef<{ photos: PhotoRecord[]; settings: StampSettings; currentId: string | null } | null>(null)
  const exportUrlsRef = useRef<string[]>([])
  const importingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const geoClientRef = useRef<GeoClient | null>(null)
  const geoReadyRef = useRef<Promise<GeoClient> | null>(null)
  const geoBatchTokenRef = useRef(0)

  useEffect(() => {
    photosRef.current = photos
  }, [photos])

  useEffect(() => {
    savePreferences(settings, browserStorage())
  }, [settings])

  useEffect(() => {
    return () => {
      geoClientRef.current?.dispose()
      previewBitmapRef.current?.close()
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current)
      for (const url of exportUrlsRef.current) URL.revokeObjectURL(url)
      for (const photo of photosRef.current) URL.revokeObjectURL(photo.thumbnailUrl)
    }
  }, [])

  const current = useMemo(() => photos.find((photo) => photo.id === currentId) ?? null, [photos, currentId])
  const sortedPhotos = useMemo(() => sortPhotos(photos, sortMode, effectiveDateOf), [photos, sortMode])
  const currentSource = useMemo(
    () => (current ? sourceOf(current, settings) : null),
    [current, settings],
  )
  const resolved = useMemo(
    () => (current && currentSource ? resolveStampContent(currentSource, settings) : null),
    [current, currentSource, settings],
  )

  const notices = useMemo<StampNotice[]>(() => {
    if (!current || !currentSource) return []
    return buildStampNotices({
      metadataStatus: current.metadata.status,
      rawDateTimeOriginal: current.metadata.rawDateTimeOriginal,
      hasExifTime: current.metadata.hasTime,
      manualDate: isValidDateInput(current.editedDate) ? current.editedDate : undefined,
      manualTime: current.editedTime,
      showDate: settings.showDate,
      showTime: settings.showTime,
      effectiveTime: currentSource.effectiveTime,
      showLocation: settings.showLocation,
      locationLabel: current ? effectiveLocation(current.location, settings.showLocation, settings.locationFormat) : undefined,
      showBabyAge: settings.showBabyAge,
      babyBirthDate: settings.babyBirthDate,
      effectiveDate: currentSource.effectiveDate,
    })
  }, [current, currentSource, settings])

  // Decode only the selected photo, at most once until the selection changes.
  useEffect(() => {
    if (!currentId) {
      setPreviewImage(null)
      return
    }
    if (decodedPhotoIdRef.current === currentId) return
    const record = photosRef.current.find((photo) => photo.id === currentId)
    if (!record) return
    let cancelled = false
    setPreviewBusy(true)
    setPreviewError(null)

    decodePhoto(record)
      .then(async (decoded) => {
        if (cancelled) {
          decoded.bitmap.close()
          return
        }
        previewBitmapRef.current?.close()
        previewBitmapRef.current = decoded.bitmap
        decodedPhotoIdRef.current = currentId
        setPreviewBusy(false)
        setPreviewFrame((value) => value + 1)
        // A clean copy for the "original / stamped" toggle. Groups are empty, so
        // rendering only applies the EXIF orientation — the export is untouched.
        try {
          const plain = renderStampedPhoto({
            bitmap: decoded.bitmap,
            orientation: record.renderOrientation,
            groups: [],
            template: 'signature',
            color: '#FFFFFF',
            maxWidth: 1500,
          })
          try {
            const blob = await canvasToBlob(plain.canvas, 'image/jpeg', 0.9)
            if (cancelled) return
            if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current)
            const url = URL.createObjectURL(blob)
            originalUrlRef.current = url
            setOriginalImage({ id: currentId, url })
          } finally {
            releaseCanvas(plain.canvas)
          }
        } catch {
          if (!cancelled) setOriginalImage(null)
        }
      })
      .catch((error) => {
        if (cancelled) return
        setPreviewBusy(false)
        setPreviewError(errorMessage(error))
      })

    return () => {
      cancelled = true
    }
  }, [currentId])

  // Render the stamp preview from the decoded photo.
  useEffect(() => {
    if (!current || !resolved || !previewBitmapRef.current) return
    if (decodedPhotoIdRef.current !== current.id) return
    let cancelled = false
    setPreviewBusy(true)
    setPreviewError(null)
    const timer = window.setTimeout(async () => {
      const bitmap = previewBitmapRef.current
      if (!bitmap) {
        if (!cancelled) setPreviewBusy(false)
        return
      }
      try {
        const groups = filterGroupsForTemplate(resolved.groups, settings.template)
        await prepareTemplateFonts(settings.template, groups)
        if (cancelled) return
        const rendered = renderStampedPhoto({
          bitmap,
          orientation: current.renderOrientation,
          groups,
          template: settings.template,
          color: settings.templateColors?.[settings.template] ?? TEMPLATES[settings.template].defaultColor,
          maxWidth: 1500,
        })
        try {
          const blob = await canvasToBlob(rendered.canvas, 'image/jpeg', 0.9)
          if (cancelled) return
          if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
          const url = URL.createObjectURL(blob)
          previewUrlRef.current = url
          setPreviewImage({
            id: current.id,
            url,
            width: rendered.outputWidth,
            height: rendered.outputHeight,
          })
          setPreviewBusy(false)
          setPreviewError(null)
        } finally {
          releaseCanvas(rendered.canvas)
        }
      } catch (error) {
        if (!cancelled) {
          setPreviewBusy(false)
          setPreviewError(errorMessage(error))
          if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
          previewUrlRef.current = null
          setPreviewImage(null)
        }
      }
    }, 60)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [current, resolved, settings.template, settings.templateColors?.[settings.template], previewFrame])

  const openPicker = useCallback(() => {
    const input = fileInputRef.current
    if (!input) return
    input.value = ''
    input.click()
  }, [])

  const handleImport = useCallback(async (files: File[], sampleSpecs?: Array<SampleSpec | undefined>) => {
    if (!files.length || importingRef.current) return
    importingRef.current = true
    const plan = planImport(photosRef.current.length, files)
    const failures = plan.rejected.map((entry) => ({
      fileName: entry.file.name,
      message: entry.message,
    }))

    setImportState({
      active: plan.accepted.length > 0,
      total: plan.accepted.length,
      done: 0,
      currentFile: plan.accepted[0]?.file.name ?? '',
      failures,
    })

    if (plan.accepted.length === 0) {
      importingRef.current = false
      return
    }

    for (let index = 0; index < plan.accepted.length; index++) {
      const entry = plan.accepted[index]
      setImportState((state) => ({ ...state, currentFile: entry.file.name }))
      try {
        const record = await loadPhotoRecord(entry.file, entry.kind)
        const spec = sampleSpecs?.[index]
        if (spec) {
          // Demonstration values for a bundled sample photo. `isSample` keeps the
          // UI honest: these dates and places are not EXIF or GPS results.
          record.isSample = true
          record.editedDate = spec.date
          record.editedTime = spec.time
          record.location = { choice: 'manual', manualLabel: spec.place }
        }
        setPhotos((previous) => [...previous, record])
        setCurrentId((previous) => previous ?? record.id)
      } catch (error) {
        failures.push({ fileName: entry.file.name, message: errorMessage(error) })
      }
      setImportState((state) => ({
        ...state,
        done: index + 1,
        failures: [...failures],
      }))
      await yieldToUi()
    }

    setImportState((state) => ({ ...state, active: false, currentFile: '', failures }))
    importingRef.current = false
  }, [])

  const onFileInput = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return
      const files = Array.from(fileList)
      if (!files.length) return
      // Keep the user gesture on the originating page. Navigate only after
      // selection so cancelling never loses the help page or its scroll position.
      if (showInfo) {
        window.history.pushState({ memoryStampEditor: true }, '', import.meta.env.BASE_URL + window.location.search)
        document.title = 'MemoryStamp'
        setPage('home')
        window.scrollTo(0, 0)
      }
      void handleImport(files)
    },
    [handleImport, showInfo],
  )

  /** Switch scene: only the four visible-field switches change. */
  function chooseScene(preset: ScenePreset) {
    setPendingPreset(preset)
    setSettings((previous) => applyScenePreset(previous, preset))
  }

  /** Load bundled examples into the same workspace with clearly labelled demo data. */
  const handleTrySamples = useCallback(
    async (count: number, preset: ScenePreset) => {
      if (importingRef.current) return
      setPendingPreset(preset)
      setSettings((previous) => applyScenePreset(previous, preset))
      try {
        const loaded = await loadSamples(count, preset)
        await handleImport(
          loaded.map((entry) => entry.file),
          loaded.map((entry) => entry.spec),
        )
      } catch (error) {
        setImportState({
          active: false,
          total: 0,
          done: 0,
          currentFile: '',
          failures: [{ fileName: t('app.sampleLoadFailed'), message: errorMessage(error) }],
        })
      }
    },
    [handleImport, t],
  )

  /** Clearing loses edits, so it is always confirmed first. */
  function requestClearAll() {
    if (!photos.length) return
    if (typeof window !== 'undefined' && !window.confirm(t('app.clearConfirm'))) return
    clearAll()
  }

  function updatePhoto(
    patch: Partial<Pick<PhotoRecord, 'editedDate' | 'editedTime'>>,
  ) {
    if (!current) return
    setPhotos((previous) =>
      previous.map((photo) => (photo.id === current.id ? { ...photo, ...patch } : photo)),
    )
  }

  function updateLocation(next: PhotoLocation) {
    if (!current) return
    setPhotos((previous) =>
      previous.map((photo) => (photo.id === current.id ? { ...photo, location: next } : photo)),
    )
  }

  function geoClientPromise(): Promise<GeoClient> {
    if (geoReadyRef.current) return geoReadyRef.current
    const client = new GeoClient(import.meta.env.BASE_URL)
    geoClientRef.current = client
    const promise = client
      .enable()
      .then(() => {
        setGeoAvailability('ready')
        return client
      })
      .catch((error: unknown) => {
        if (geoReadyRef.current === promise) geoReadyRef.current = null
        if (geoClientRef.current === client) geoClientRef.current = null
        client.dispose()
        setGeoAvailability('unavailable')
        throw error
      })
    geoReadyRef.current = promise
    return promise
  }

  async function detectPlacesFor(photo: PhotoRecord): Promise<void> {
    const gps = photo.metadata.gps
    if (!gps) return
    const requestId = (photo.location.requestId ?? 0) + 1
    setGeoAvailability((previous) => (previous === 'ready' ? previous : 'loading'))
    setPhotos((previous) =>
      previous.map((item) =>
        item.id === photo.id ? { ...item, location: requestLocation(item.location, requestId) } : item,
      ),
    )
    try {
      const client = await geoClientPromise()
      const result = await client.detect(gps.latitude, gps.longitude)
      setPhotos((previous) =>
        previous.map((item) =>
          item.id === photo.id
            ? { ...item, location: acceptGeoResult(item.location, requestId, result) }
            : item,
        ),
      )
    } catch (error) {
      if (error instanceof GeoAbortError) return
      setGeoAvailability('unavailable')
      setPhotos((previous) =>
        previous.map((item) =>
          item.id === photo.id
            ? {
                ...item,
                location: acceptGeoResult(item.location, requestId, {
                  status: 'unavailable',
                  reasonCode: 'worker_unavailable',
                }),
              }
            : item,
        ),
      )
    }
  }

  async function detectAllPlaces(): Promise<void> {
    if (geoBatch.status === 'running' || geoBatch.status === 'loading') return
    const targets = photosRef.current.filter((photo) => photo.metadata.gps)
    if (!targets.length) return
    const token = geoBatchTokenRef.current + 1
    geoBatchTokenRef.current = token
    setGeoBatch({ ...INITIAL_GEO_BATCH, status: 'loading', total: targets.length })
    let client: GeoClient
    try {
      client = await geoClientPromise()
    } catch {
      setGeoBatch((previous) => ({ ...previous, status: 'error' }))
      return
    }
    if (geoBatchTokenRef.current !== token) return
    setGeoBatch((previous) => ({ ...previous, status: 'running' }))

    let suggested = 0
    let needsConfirmation = 0
    let noMatch = 0
    let failed = 0

    for (const photo of targets) {
      if (geoBatchTokenRef.current !== token) break
      const gps = photo.metadata.gps
      if (!gps) continue
      const requestId = (photo.location.requestId ?? 0) + 1
      setPhotos((previous) =>
        previous.map((item) =>
          item.id === photo.id ? { ...item, location: requestLocation(item.location, requestId) } : item,
        ),
      )
      try {
        const result = await client.detect(gps.latitude, gps.longitude)
        if (result.status === 'suggested') suggested += 1
        else if (result.status === 'needs_confirmation') needsConfirmation += 1
        else if (result.status === 'no_match') noMatch += 1
        setPhotos((previous) =>
          previous.map((item) =>
            item.id === photo.id
              ? { ...item, location: acceptGeoResult(item.location, requestId, result) }
              : item,
          ),
        )
      } catch (error) {
        if (error instanceof GeoAbortError) break
        failed += 1
        setPhotos((previous) =>
          previous.map((item) =>
            item.id === photo.id
              ? {
                  ...item,
                  location: acceptGeoResult(item.location, requestId, {
                    status: 'unavailable',
                    reasonCode: 'worker_unavailable',
                  }),
                }
              : item,
          ),
        )
      }
      setGeoBatch((previous) => ({
        ...previous,
        done: previous.done + 1,
        suggested,
        needsConfirmation,
        noMatch,
        failed,
      }))
    }

    if (geoBatchTokenRef.current === token) {
      setGeoBatch((previous) => ({
        ...previous,
        status: 'done',
        suggested,
        needsConfirmation,
        noMatch,
        failed,
      }))
    }
  }

  function cancelPlaceDetection() {
    geoBatchTokenRef.current += 1
    geoClientRef.current?.cancelAll()
    setGeoBatch((previous) =>
      previous.status === 'loading' || previous.status === 'running'
        ? { ...previous, status: 'idle' }
        : previous,
    )
  }

  function applyPlaceSuggestions() {
    setPhotos((previous) =>
      previous.map((photo) =>
        isBatchApplicable(photo) ? { ...photo, location: useSuggestion(photo.location) } : photo,
      ),
    )
  }

  function updateSettings(patch: Partial<StampSettings>) {
    setSettings((previous) => ({ ...previous, ...patch }))
  }

  function clearExportResults() {
    for (const url of exportUrlsRef.current) URL.revokeObjectURL(url)
    exportUrlsRef.current = []
    setExportState(INITIAL_EXPORT)
  }

  function toggleSelection(id: string) {
    setPhotos((previous) =>
      previous.map((photo) =>
        photo.id === id ? { ...photo, selectedForExport: !photo.selectedForExport } : photo,
      ),
    )
  }

  function setAllSelected(selected: boolean) {
    setPhotos((previous) => previous.map((photo) => ({ ...photo, selectedForExport: selected })))
  }

  function removeCurrent() {
    if (!current) return
    abortRef.current?.abort()
    URL.revokeObjectURL(current.thumbnailUrl)
    const remaining = photos.filter((photo) => photo.id !== current.id)
    const oldIndex = photos.findIndex((photo) => photo.id === current.id)
    setPhotos(remaining)
    setCurrentId(remaining[Math.min(oldIndex, remaining.length - 1)]?.id ?? null)
    if (decodedPhotoIdRef.current === current.id) {
      previewBitmapRef.current?.close()
      previewBitmapRef.current = null
      decodedPhotoIdRef.current = null
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
      if (originalUrlRef.current) {
        URL.revokeObjectURL(originalUrlRef.current)
        originalUrlRef.current = null
      }
      setPreviewImage(null)
      setOriginalImage(null)
    }
    clearExportResults()
  }

  function clearAll() {
    abortRef.current?.abort()
    geoBatchTokenRef.current += 1
    geoClientRef.current?.dispose()
    geoClientRef.current = null
    geoReadyRef.current = null
    setGeoAvailability('off')
    setGeoBatch(INITIAL_GEO_BATCH)
    for (const photo of photosRef.current) URL.revokeObjectURL(photo.thumbnailUrl)
    previewBitmapRef.current?.close()
    previewBitmapRef.current = null
    decodedPhotoIdRef.current = null
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    if (originalUrlRef.current) {
      URL.revokeObjectURL(originalUrlRef.current)
      originalUrlRef.current = null
    }
    setPreviewImage(null)
    setOriginalImage(null)
    setPreviewOriginal(false)
    setPreviewError(null)
    setPhotos([])
    setCurrentId(null)
    setImportState(INITIAL_IMPORT)
    clearExportResults()
  }

  const selectedPhotos = useMemo(() => photos.filter((photo) => photo.selectedForExport), [photos])
  const isBatch = photos.length > 1
  const scenePreset = useMemo(() => matchScenePreset(settings), [settings])
  const applicableSuggestions = useMemo(() => countBatchApplicable(photos), [photos])
  const detectablePhotos = useMemo(
    () => photos.filter((photo) => Boolean(photo.metadata.gps)).length,
    [photos],
  )
  const missingDatePhotos = useMemo(
    () => (settings.showDate ? selectedPhotos.filter((photo) => !effectiveDateOf(photo)) : []),
    [selectedPhotos, settings.showDate],
  )

  const exportDisabledReason =
    exportState.status === 'running'
      ? null
      : photos.length === 0
        ? t('app.chooseAtLeastOne')
        : selectedPhotos.length === 0
          ? t('app.selectAtLeastOneExport')
          : missingDatePhotos.length > 0
            ? t('app.needsDate', { count: missingDatePhotos.length })
            : null

  // The current-photo JPEG is independent from the batch selection (UX-R02).
  const currentDisabledReason =
    exportState.status === 'running'
      ? null
      : !current
        ? t('app.chooseAtLeastOne')
        : settings.showDate && !effectiveDateOf(current)
          ? t('app.needsDate', { count: 1 })
          : null

  async function handleExport(targets: PhotoRecord[]) {
    if (exportState.status === 'running') return
    if (!targets.length) return
    if (settings.showDate && targets.some((photo) => !effectiveDateOf(photo))) return

    exportSnapshotRef.current = { photos, settings, currentId }
    const snapshot = { ...settings }
    const names = assignUniqueExportNames(targets.map((photo) => photo.fileName))
    const items = targets.map((photo, index) => ({ photo, name: names[index] }))
    const plans = planZipParts(items)

    abortRef.current?.abort()
    clearExportResults()
    const controller = new AbortController()
    abortRef.current = controller

    setExportState({
      ...INITIAL_EXPORT,
      status: 'running',
      total: targets.length,
      currentFile: targets[0].fileName,
    })

    const files: ExportFile[] = []
    const parts: ZipPart[] = []
    const failures: ExportFailure[] = []
    let base = 0

    for (const plan of plans) {
      if (controller.signal.aborted) break

      const queueResult = await runQueue(
        plan.items,
        async (item) => {
          setExportState((state) => ({ ...state, currentFile: item.photo.fileName }))
          const decoded = await decodePhoto(item.photo)
          const source = sourceOf(item.photo, snapshot)
          const content = resolveStampContent(source, snapshot)
          let rendered
          try {
            const groups = filterGroupsForTemplate(content.groups, snapshot.template)
            await prepareTemplateFonts(snapshot.template, groups)
            rendered = renderStampedPhoto({
              bitmap: decoded.bitmap,
              orientation: item.photo.renderOrientation,
              groups,
              template: snapshot.template,
              color: (snapshot.templateColors as any)?.[snapshot.template] ?? TEMPLATES[snapshot.template].defaultColor,
            })
          } finally {
            decoded.bitmap.close()
          }

          const date = effectiveDateOf(item.photo)
          const time = effectiveTimeOf(item.photo)
          const dateMode: DateWriteMode = date ? (time ? 'full' : 'date-only') : 'none'
          const expectedExifDateTime =
            dateMode === 'full' && date ? buildExifDateTime(date, time) : null
          if (dateMode === 'full' && !expectedExifDateTime) {
            throw new Error('The selected date and time could not be written in EXIF format.')
          }

          try {
            const result = await exportStampedJpeg(rendered.canvas, snapshot.jpegQuality, {
              dateMode,
              expectedExifDateTime,
              sourceHadOffset: item.photo.metadata.rawOffsetTimeOriginal,
            })
            const verification = await verifyExportedJpeg(
              result.blob,
              {
                width: rendered.outputWidth,
                height: rendered.outputHeight,
                dateMode,
                expectedExifDateTime,
                sourceHadOffset: item.photo.metadata.rawOffsetTimeOriginal,
              },
              { checkDimensions: false },
            )
            if (!verification.passed) {
              const failed = verification.checks
                .filter((check) => check.status === 'fail')
                .map((check) => check.label)
                .join('; ')
              throw new Error(`Export check failed: ${failed}`)
            }
            return { name: item.name, blob: result.blob }
          } finally {
            releaseCanvas(rendered.canvas)
          }
        },
        {
          concurrency: defaultConcurrency(),
          signal: controller.signal,
          onProgress: (progress) => {
            setExportState((state) => ({
              ...state,
              completed: base + progress.completed,
              succeeded: base + progress.succeeded,
              failed: base + progress.failed,
            }))
          },
        },
      )

      base += plan.items.length

      const successes = queueResult.results.filter(
        (value): value is { name: string; blob: Blob } => Boolean(value),
      )
      for (const failure of queueResult.failures) {
        failures.push({
          fileName: plan.items[failure.index]?.photo.fileName ?? 'Photo',
          message: failure.error.message,
        })
      }

      if (successes.length > 0) {
        // PRD §10.3: a single photo is a direct JPEG, not a one-item ZIP.
        if (targets.length === 1 && successes.length === 1) {
          const url = URL.createObjectURL(successes[0].blob)
          exportUrlsRef.current.push(url)
          files.push({ name: successes[0].name, url, bytes: successes[0].blob.size })
        } else {
          try {
            const zipBlob = await createGroupZip(successes)
            const url = URL.createObjectURL(zipBlob)
            exportUrlsRef.current.push(url)
            parts.push({
              name: plan.name,
              url,
              count: successes.length,
              bytes: zipBlob.size,
            })
          } catch (error) {
            for (const success of successes) {
              failures.push({
                fileName: success.name,
                message: t('app.exportZipTooBig', { error: errorMessage(error) }),
              })
            }
          }
        }
      }

      setExportState((state) => ({
        ...state,
        files: [...files],
        parts: [...parts],
        failures: [...failures],
      }))

      if (queueResult.aborted) break
    }

    const aborted = controller.signal.aborted
    const succeeded = files.length + parts.reduce((sum, part) => sum + part.count, 0)
    setExportState((state) => ({
      ...state,
      status: aborted ? 'canceled' : 'done',
      currentFile: '',
      files,
      parts,
      failures,
      succeeded,
      failed: failures.length,
      completed: aborted ? state.completed : targets.length,
    }))
    abortRef.current = null
  }

  /** Batch export: only the photos explicitly ticked for export. */
  function handleCreate() {
    void handleExport(photos.filter((photo) => photo.selectedForExport))
  }

  /** Single export of the current photo, even when it is not ticked (UX-R02). */
  function handleExportCurrent() {
    void handleExport(current ? [current] : [])
  }

  const staleExport = exportSnapshotRef.current !== null && (exportSnapshotRef.current.photos !== photos || exportSnapshotRef.current.settings !== settings || exportSnapshotRef.current.currentId !== currentId)
  useEffect(() => {
    if (staleExport && exportState.status !== 'running' && exportState.status !== 'idle') {
      clearExportResults()
      exportSnapshotRef.current = null
    }
  }, [staleExport, exportState.status])
  const visibleExport = staleExport && exportState.status !== 'running' ? INITIAL_EXPORT : exportState
  const downloads = [...visibleExport.files, ...visibleExport.parts]
  const finished = visibleExport.status === 'done' || visibleExport.status === 'canceled'
  const showResults = () => document.getElementById('export-results')?.scrollIntoView({ block: 'start', behavior: 'smooth' })

  const shownPreview = current && previewImage?.id === current.id ? previewImage : null
  const shownOriginal = current && originalImage?.id === current.id ? originalImage : null
  const displayImage = previewOriginal && shownOriginal ? shownOriginal : shownPreview
  const allSelected = photos.length > 0 && photos.every((photo) => photo.selectedForExport)

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif"
      className="hidden"
      data-testid="file-input"
      onChange={(event) => {
        onFileInput(event.target.files)
        event.target.value = ''
      }}
    />
  )

  if (showInfo && InfoPage) {
    return <>{fileInput}<InfoPage onChoose={openPicker} /></>
  }

  return (
    <div className={photos.length ? (isBatch ? "min-h-screen pb-24 xl:pb-0" : "min-h-screen pb-24 lg:pb-0") : "min-h-screen"}>
      <SiteHeader />

      {fileInput}

      {importState.active || importState.failures.length > 0 ? (
        <ImportBanner
          state={importState}
          onDismiss={() => setImportState((state) => ({ ...state, failures: [] }))}
        />
      ) : null}

      {photos.length === 0 ? (
        <main>
          <Hero
            onChoose={openPicker}
            onFiles={handleImport}
            onTry={(count) => {
              void handleTrySamples(count, pendingPreset)
            }}
            busy={importState.active}
          />
          <div className="mt-16">
            <SceneStrip
              pendingPreset={pendingPreset}
              onScene={chooseScene}
              onTry={(preset) => {
                void handleTrySamples(1, preset)
              }}
            />
          </div>
          <div className="mt-20">
            <ExampleGallery
              onTry={(count) => {
                void handleTrySamples(count, pendingPreset)
              }}
            />
          </div>
          <div className="mt-20">
            <HowStrip />
          </div>
          <div className="mt-16">
            <PrivacyBand />
          </div>
          <div className="mt-20">
            <ClosingCall onChoose={openPicker} />
          </div>
        </main>
      ) : (
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:pb-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{t('app.yourPhotos')}</p>
              <h1 className="mt-1 font-serif text-3xl leading-tight" data-testid="photo-count">
                {t('app.photoCount', { count: photos.length })}
                <span className="ml-2 text-base font-normal text-muted">
                  · {t('app.selected', { count: selectedPhotos.length })}
                </span>
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn" onClick={openPicker} data-testid="add-photos">
                {t('app.addPhotos')}
              </button>
              <button
                type="button"
                className="btn text-xs"
                onClick={() => setAllSelected(!allSelected)}
                data-testid="toggle-select-all"
              >
                {allSelected ? t('app.deselectAll') : t('app.selectAll')}
              </button>
              <button
                type="button"
                className="btn text-xs text-muted"
                onClick={requestClearAll}
                data-testid="clear-all"
              >
                {t('app.clearAll')}
              </button>
            </div>
          </div>

          <div
            className={`mt-5 grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 ${
              isBatch
                ? 'xl:grid-cols-[200px_minmax(0,1fr)_400px] xl:grid-rows-[auto_1fr]'
                : 'lg:grid-cols-[minmax(0,1fr)_400px]'
            }`}
          >
            {isBatch ? (
              <aside className="card min-w-0 order-1 p-3 xl:order-none xl:row-span-2 xl:sticky xl:top-20" data-testid="photo-rail">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    {t('app.yourPhotos')}
                  </h2>
                  <span className="text-[11px] text-muted">{photos.length}</span>
                </div>
                <div className="hidden xl:block"><PhotoStrip
                  variant="rail"
                  photos={sortedPhotos}
                  currentId={currentId}
                  showDate={settings.showDate}
                  onSelect={setCurrentId}
                  onToggle={toggleSelection}
                /></div>
                <div className="xl:hidden"><PhotoStrip
                  photos={sortedPhotos} currentId={currentId} showDate={settings.showDate}
                  onSelect={setCurrentId} onToggle={toggleSelection}
                /></div>
              <div className="mt-2 mb-2 flex items-center justify-between flex-wrap gap-2 text-[11px] text-muted">
                <label htmlFor="photo-sort">{t('app.sortLabel')}</label>
                <select
                  id="photo-sort"
                  data-testid="photo-sort"
                  className="rounded-md border border-line bg-white px-2 py-1 text-[11px] text-ink"
                  value={sortMode}
                  onChange={(event) => setSortMode(event.target.value as PhotoSortMode)}
                >
                  <option value="import">{t('app.sortImport')}</option>
                  <option value="date-asc">{t('app.sortDateAsc')}</option>
                  <option value="date-desc">{t('app.sortDateDesc')}</option>
                </select>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('app.photoStripHint')}</p>
              </aside>
            ) : null}

            <section className={`card min-w-0 p-4 sm:p-5 ${isBatch ? 'order-2 xl:order-none' : 'order-1'}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 max-w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl">{t('app.preview')}</h2>
                    {current?.isSample ? (
                      <span className="chip border-sky-200 bg-sky-50 text-sky-700" data-testid="sample-badge">
                        {t('app.sampleBadge')}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-muted" data-testid="current-filename">
                    {current?.fileName ?? t('app.noPhotoSelected')}
                    {shownPreview ? ` · ${shownPreview.width} × ${shownPreview.height} px` : ''}
                  </p>
                  {current?.isSample ? (
                    <p className="mt-1 text-[11px] leading-relaxed text-muted" data-testid="sample-note">
                      {t('app.sampleNote')}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn text-xs"
                    data-testid="preview-original-toggle"
                    aria-pressed={previewOriginal}
                    onClick={() => setPreviewOriginal((value) => !value)}
                  >
                    {previewOriginal ? t('app.previewStamped') : t('app.previewOriginal')}
                  </button>
                  <button
                    type="button"
                    className="btn text-xs text-muted"
                    onClick={removeCurrent}
                    data-testid="remove-photo"
                  >
                    {t('app.removeThisPhoto')}
                  </button>
                </div>
              </div>

              {previewError ? (
                <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {previewError}
                </p>
              ) : null}

              <div className="relative mt-3 flex min-h-[280px] items-center justify-center overflow-hidden rounded-2xl bg-[#efe9df] p-2 sm:min-h-[360px] sm:p-4">
                {displayImage ? (
                  <img
                    src={displayImage.url}
                    alt={`Preview of ${current?.fileName ?? 'photo'}`}
                    data-testid="preview-image"
                    data-preview-mode={previewOriginal && shownOriginal ? 'original' : 'stamped'}
                    className={`max-h-[64vh] w-auto max-w-full rounded-md shadow-[0_18px_40px_-24px_rgba(38,34,25,0.6)] transition-opacity ${
                      previewBusy ? 'opacity-50' : 'opacity-100'
                    }`}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-sm text-muted" data-testid="preview-busy">
                    <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
                    {t('app.preparingPreview')}
                  </div>
                )}
                {previewBusy && shownPreview ? (
                  <span data-testid="preview-rendering" className="absolute bottom-3 right-3 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white">
                    {t('app.loadingPhoto')}
                  </span>
                ) : null}
              </div>

            </section>

            <div className={isBatch ? 'min-w-0 order-3 xl:order-none xl:row-span-2' : 'min-w-0 order-2 lg:row-span-2'}>
              {current ? (
                <EditorPanel
                  photo={current}
                  effectiveDate={currentSource?.effectiveDate}
                  effectiveTime={currentSource?.effectiveTime}
                  settings={settings}
                  notices={notices}
                  geoAvailability={geoAvailability}
                  onSettings={updateSettings}
                  onPhoto={updatePhoto}
                  onLocation={updateLocation}
                  resolvePosition={async (lat, lon) => (await geoClientPromise()).detect(lat, lon)}
                  onDetect={() => {
                    void detectPlacesFor(current)
                  }}
                  onResetDate={() => updatePhoto({ editedDate: '', editedTime: '' })}
                  onScene={chooseScene}
                  activeScene={scenePreset}
                />
              ) : null}
            </div>

            <div className={isBatch ? 'min-w-0 order-4 xl:order-none xl:col-start-2' : 'min-w-0 order-3'}>
              <ExportPanel
                state={visibleExport}
                selectedCount={selectedPhotos.length}
                totalCount={photos.length}
                missingDates={missingDatePhotos.length}
                quality={settings.jpegQuality}
                onQuality={(value) => updateSettings({ jpegQuality: value })}
                onCreate={handleCreate}
                onCancel={() => abortRef.current?.abort()}
                disabledReason={exportDisabledReason}
                geoBatch={geoBatch}
                detectablePhotos={detectablePhotos}
                applicableSuggestions={applicableSuggestions}
                onDetectAll={() => {
                  void detectAllPlaces()
                }}
                onCancelDetection={cancelPlaceDetection}
                onApplySuggestions={applyPlaceSuggestions}
                currentFileName={current?.fileName}
                currentDisabledReason={currentDisabledReason}
                onExportCurrent={handleExportCurrent}
                onContinue={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                onNewTask={requestClearAll}
              />
            </div>
          </div>
        </main>
      )}

      <SiteFooter />

      {photos.length > 0 ? (
        <div
          className={`fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-paper/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur ${isBatch ? "xl:hidden" : "lg:hidden"}`}
          data-testid="sticky-bar"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">
                {t('app.selected', { count: selectedPhotos.length })}
              </p>
              <p role="status" className="text-[11px] text-muted">
                {exportState.status === 'running' ? t('app.mobileCreating', { completed: exportState.completed, total: exportState.total })
                  : finished ? t(downloads.length ? 'app.mobileFinished' : 'app.mobileFailed')
                  : missingDatePhotos.length ? t('app.mobileNeedsDate', { count: missingDatePhotos.length })
                  : t('app.mobileReady')}
              </p>
            </div>
            {finished && downloads.length === 1 && visibleExport.failed === 0 && visibleExport.status === 'done' ? (
              <a className="btn-accent shrink-0 px-3 py-2.5 text-sm" data-testid="mobile-download" href={downloads[0].url} download={downloads[0].name}>
                {t(visibleExport.parts.length ? 'app.mobileDownloadZip' : 'app.mobileDownloadPhoto')}
              </a>
            ) : (
              <button type="button" className="btn-accent shrink-0 px-3 py-2.5 text-sm"
                data-testid="create-button-mobile"
                onClick={finished ? showResults : handleCreate}
                disabled={!finished && (Boolean(exportDisabledReason) || exportState.status === 'running')}>
                {exportState.status === 'running' ? t('export.createRunning', { completed: exportState.completed, total: exportState.total })
                  : finished ? t('app.mobileResults') : t('app.mobileCreate')}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
