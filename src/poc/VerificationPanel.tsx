import type { VerificationReport } from '@/features/export/exportJpeg'

interface VerificationPanelProps {
  report: VerificationReport | null
  warning?: string | null
  error?: string | null
  busy?: boolean
}

const STATUS_STYLE = {
  pass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  fail: 'border-red-200 bg-red-50 text-red-700',
  skip: 'border-line bg-white text-muted',
} as const

const STATUS_MARK = {
  pass: '通过',
  fail: '失败',
  skip: '提示',
} as const

export default function VerificationPanel({ report, warning, error, busy }: VerificationPanelProps) {
  return (
    <section className="card p-5">
      <h2 className="font-serif text-lg">导出校验</h2>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        导出后会对生成的 JPEG 再次解码和解析。以下结果来自实际导出的字节，而不是写入器的意图。
      </p>

      {error ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {warning ? (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {warning}
        </p>
      ) : null}

      {busy ? <p className="mt-4 text-sm text-muted">正在导出并校验 JPEG…</p> : null}

      {!busy && !report && !error ? (
        <p className="mt-4 rounded-lg border border-dashed border-line px-3 py-6 text-center text-sm text-muted">
          导出一张 JPEG 后运行校验。
        </p>
      ) : null}

      {report ? (
        <div className="mt-4" data-testid="verification-report">
          <div
            className={`mb-3 rounded-lg border px-3 py-2 text-sm font-semibold ${
              report.passed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {report.passed
              ? '本次导出的所有必需检查均已通过。'
              : '一项或多项必需检查失败。使用文件前请查看下方详情。'}
          </div>
          <ul className="space-y-2">
            {report.checks.map((check) => (
              <li key={check.id} className="rounded-lg border border-line/70 px-3 py-2">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-medium">{check.label}</span>
                  <span className={`chip shrink-0 ${STATUS_STYLE[check.status]}`}>{STATUS_MARK[check.status]}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted">{check.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
