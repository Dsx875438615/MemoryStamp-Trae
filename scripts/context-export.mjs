// Offline, whitelist-only export of authoritative project context.
// See docs/changes/CR-001-AI-Workflow.md §9 (WF-002 / WF-010 / WF-011).
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
export const PROJECT_ROOT = resolve(SCRIPT_DIR, '..')

/** Explicit whitelist. Nothing else (source, photos, fixtures, .git, secrets) is exported. */
export const CONTEXT_FILES = [
  'CONTEXT.md',
  'AGENTS.md',
  'README.md',
  'CHANGELOG.md',
  'docs/PROJECT_CONTEXT.md',
  'docs/PRD.md',
  'docs/TASKS.md',
  'docs/HANDOVER.md',
  'docs/ARCHITECTURE.md',
  'docs/DECISIONS.md',
  'docs/ROADMAP.md',
  'docs/DEPLOYMENT.md',
  'docs/TEST_CASES.md',
  'docs/FEASIBILITY.md',
  'docs/WORKFLOW_VALIDATION.md',
  'docs/GPS_FEASIBILITY.md',
  'docs/GPS_TEST_CASES.md',
  'docs/changes/INDEX.md',
  'docs/changes/CR-001-AI-Workflow.md',
  'docs/changes/CR-002-I18N.md',
  'docs/changes/CR-003-GPS-Offline.md',
]

// Rule names only are reported; matched content is never printed or stored.
const SECRET_RULES = [
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/],
  ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})\b/],
  ['aws-access-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{30,}\b/],
  ['generic-api-secret', /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b/],
  ['credential-assignment', /(?:^|\n)\s*(?:authorization|x-api-key|api[_-]?key|access[_-]?token|password|secret)\s*[:=]\s*['"]?[^\s'"`]{8,}/i],
  ['url-credentials', /https?:\/\/[^\s/:@]+:[^\s/@]+@/i],
]

export function redactionFindings(text) {
  return SECRET_RULES.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
}

function gitInfo(root) {
  const run = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  try {
    const branch = run(['rev-parse', '--abbrev-ref', 'HEAD']) || 'unknown'
    const head = run(['rev-parse', 'HEAD']) || 'unknown'
    const status = run(['status', '--porcelain', '--untracked-files=no'])
    return { branch, head, dirty: status.length > 0, dirtyCount: status ? status.split('\n').length : 0 }
  } catch {
    return { branch: 'unknown', head: 'unknown', dirty: false, dirtyCount: 0, gitError: true }
  }
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function timestampSlug(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
}

/**
 * Build a context ZIP and its MANIFEST.md.
 * @param {{root?: string, outDir?: string, now?: Date, info?: object, fileName?: string}} options
 */
export function createContextExport(options = {}) {
  const root = resolve(options.root ?? PROJECT_ROOT)
  const outDir = resolve(options.outDir ?? join(root, 'context-export'))
  const now = options.now ?? new Date()
  const info = options.info ?? gitInfo(root)

  const entries = {}
  const rows = []
  const missing = []
  const findings = []
  for (const path of CONTEXT_FILES) {
    const absolute = join(root, path)
    if (!existsSync(absolute)) {
      missing.push(path)
      continue
    }
    const bytes = readFileSync(absolute)
    const found = redactionFindings(bytes.toString('utf8'))
    if (found.length) findings.push({ path, rules: found })
    entries[path] = bytes
    rows.push(`| ${path} | ${sha256(bytes)} |`)
  }

  if (findings.length) {
    const detail = findings.map((f) => `${f.path} (${f.rules.join(', ')})`).join('; ')
    throw new Error(`Refusing context export: suspected sensitive values found in ${detail}. No secret values were printed.`)
  }

  const source = info.gitError ? '本地工作区快照（Git 信息不可用）' : '本地工作区快照（不等同远程提交快照）'
  const manifest = [
    '# MemoryStamp 上下文导出清单',
    '',
    `- 导出时间（UTC）：${now.toISOString()}`,
    `- 来源类型：${source}`,
    `- 分支：${info.branch}`,
    `- HEAD：${info.head}`,
    `- 工作区状态：${info.gitError ? '未知（无法读取 Git 元数据）' : info.dirty ? `有未提交修改（${info.dirtyCount} 项）` : '干净'}`,
    `- 文件数：${rows.length}；缺失：${missing.length}`,
    '- 脱敏检查：PASS（未发现疑似凭证；仅报告规则名，不输出内容）',
    '- 文件选择：显式白名单；不含业务源码、依赖、图片、测试夹具、.git 或凭证。',
    '',
    '## 包含文件（路径 | SHA-256）',
    '',
    ...rows,
    '',
    '## 缺失文件',
    '',
    ...(missing.length ? missing.map((path) => `- ${path}`) : ['- 无']),
    '',
    '## 使用说明',
    '',
    '本清单记录的是导出时刻的本地工作区，不冒充远端最新提交。请先阅读 MANIFEST，再按 CONTEXT.md 的阅读顺序查阅；导出文件不包含实时状态或私有素材。',
    '',
  ].join('\n')

  const manifestBytes = Buffer.from(manifest, 'utf8')
  entries['MANIFEST.md'] = manifestBytes
  mkdirSync(outDir, { recursive: true })
  const fileName = options.fileName ?? `memorystamp-context-${timestampSlug(now)}.zip`
  const zipPath = join(outDir, fileName)
  writeFileSync(zipPath, zipSync(entries, { level: 6 }))
  return { zipPath, manifestPath: join(outDir, 'MANIFEST.md'), manifest, included: rows.length, missing }
}

function main() {
  const argv = process.argv.slice(2)
  const valueOf = (flag, fallback) => {
    const i = argv.indexOf(flag)
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
  }
  try {
    const result = createContextExport({
      root: valueOf('--root', PROJECT_ROOT),
      outDir: valueOf('--out', undefined),
    })
    writeFileSync(result.manifestPath, result.manifest)
    console.log(`Context export: ${result.zipPath}`)
    console.log(`Manifest: ${result.manifestPath}`)
    console.log(`Included: ${result.included} file(s), missing: ${result.missing.length}`)
  } catch (error) {
    console.error(`Context export failed: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
