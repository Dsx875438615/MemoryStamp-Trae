import { useState, type ReactNode } from 'react'
import { formatBytes } from '@/utils/fileRules'
import { getOrientationTransform, orientationLabel } from '@/features/render/orientation'
import type { LoadedPhoto } from '@/poc/types'

const STATUS_STYLE: Record<string, string> = {
  valid: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  missing: 'border-amber-200 bg-amber-50 text-amber-700',
  invalid: 'border-red-200 bg-red-50 text-red-700',
  parse_error: 'border-red-200 bg-red-50 text-red-700',
}

const STATUS_LABEL: Record<string, string> = {
  valid: 'EXIF 日期有效',
  missing: '缺少日期',
  invalid: '日期无效',
  parse_error: 'EXIF 解析错误',
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 py-2 last:border-b-0">
      <dt className="shrink-0 text-xs font-medium uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="text-right text-sm leading-relaxed text-ink">{children}</dd>
    </div>
  )
}

export default function MetadataPanel({ photo }: { photo: LoadedPhoto }) {
  const [revealGps, setRevealGps] = useState(false)
  const transform = getOrientationTransform(photo.orientation, photo.decodedWidth, photo.decodedHeight)
  const metadata = photo.metadata
  const gps = metadata.gps

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg">照片与 EXIF</h2>
          <p className="mt-0.5 text-xs text-muted">从原始 File 对象读取，读取前不会重新编码。</p>
        </div>
        <span className={`chip ${STATUS_STYLE[metadata.status] ?? STATUS_STYLE.missing}`} data-testid="exif-status">
          {STATUS_LABEL[metadata.status] ?? metadata.status}
        </span>
      </div>

      <dl>
        <Row label="文件">{photo.fileName}</Row>
        <Row label="类型">
          {photo.mimeType || '未知'} · {formatBytes(photo.size)}
        </Row>
        <Row label="解码尺寸">
          <span data-testid="decoded-size">
            {photo.decodedWidth} × {photo.decodedHeight} px
          </span>
        </Row>
        <Row label="方向">
          {orientationLabel(photo.orientation)}
          {transform.swapAxes ? ` · 摆正后 ${transform.outputWidth} × ${transform.outputHeight} px` : ''}
        </Row>
        <Row label="DateTimeOriginal">
          {metadata.rawDateTimeOriginal ? (
            <span className="font-mono text-[13px]" data-testid="raw-datetime">
              {metadata.rawDateTimeOriginal}
            </span>
          ) : (
            <span className="text-muted">未提供 — 未编造日期</span>
          )}
        </Row>
        {metadata.parsedDate ? (
          <Row label="本地日历">
            {metadata.parsedDate}
            {metadata.parsedTime ? ` · ${metadata.parsedTime}` : ' · 未提供时间'}
          </Row>
        ) : null}
        <Row label="OffsetTimeOriginal">
          {metadata.rawOffsetTimeOriginal ?? <span className="text-muted">未提供</span>}
        </Row>
        <Row label="GPS">
          {gps ? (
            <span>
              <span className="text-muted">存在（默认隐藏）</span>
              <button
                type="button"
                className="ml-2 rounded border border-line px-2 py-0.5 text-xs font-medium hover:border-accent/60"
                onClick={() => setRevealGps((value) => !value)}
              >
                {revealGps ? '隐藏' : '显示'}
              </button>
              {revealGps ? (
                <span className="mt-1 block font-mono text-[13px]">
                  {gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="text-muted">无</span>
          )}
        </Row>
        {metadata.cameraMake || metadata.cameraModel ? (
          <Row label="相机">
            {[metadata.cameraMake, metadata.cameraModel].filter(Boolean).join(' ')}
          </Row>
        ) : null}
        {metadata.error ? (
          <Row label="诊断">
            <span className="font-mono text-xs text-red-600">{metadata.error}</span>
          </Row>
        ) : null}
      </dl>

      <p className="mt-4 rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-muted">
        文件修改时间和文件名中的日期都不会被当作拍摄日期。GPS 坐标只保留在当前标签页，不会写入导出文件。
      </p>
    </section>
  )
}
