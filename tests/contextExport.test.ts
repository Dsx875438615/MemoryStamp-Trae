import { describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync } from 'fflate'
import { CONTEXT_FILES, createContextExport, redactionFindings } from '../scripts/context-export.mjs'

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'memorystamp-context-'))
  for (const file of CONTEXT_FILES) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `# ${file}\nProject context placeholder.\n`)
  }
  return root
}

const info = { branch: 'main', head: 'abc123', dirty: true, dirtyCount: 2 }

describe('WF-002 context export', () => {
  it('exports only whitelisted files with an accurate manifest', () => {
    const root = fixture()
    try {
      writeFileSync(join(root, 'private-photo.jpg'), 'not context')
      const outDir = join(root, 'export')
      const result = createContextExport({ root, outDir, info, fileName: 'snapshot.zip' })
      expect(result.missing).toEqual([])
      expect(result.included).toBe(CONTEXT_FILES.length)
      expect(result.manifest).toContain('- 分支：main')
      expect(result.manifest).toContain('- HEAD：abc123')
      expect(result.manifest).toContain('有未提交修改（2 项）')
      expect(result.manifest).toContain('本地工作区快照')

      const entries = unzipSync(readFileSync(result.zipPath))
      expect(Object.keys(entries).sort()).toEqual([...CONTEXT_FILES, 'MANIFEST.md'].sort())
      expect(new TextDecoder().decode(entries['MANIFEST.md'])).toContain('脱敏检查：PASS')
      expect(entries['private-photo.jpg']).toBeUndefined()
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('records missing whitelist files instead of silently skipping them', () => {
    const root = fixture()
    try {
      rmSync(join(root, 'docs/HANDOVER.md'))
      const result = createContextExport({ root, outDir: join(root, 'export'), info, fileName: 'missing.zip' })
      expect(result.missing).toEqual(['docs/HANDOVER.md'])
      expect(result.manifest).toContain('- docs/HANDOVER.md')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('refuses suspected secrets without writing a ZIP or printing the secret', () => {
    const root = fixture()
    try {
      writeFileSync(join(root, 'docs/PRD.md'), 'api_key: "supersecretvalue1234"\n')
      expect(redactionFindings('api_key: "supersecretvalue1234"')).toContain('credential-assignment')
      expect(() => createContextExport({ root, outDir: join(root, 'export'), info, fileName: 'secret.zip' }))
        .toThrow(/Refusing context export/)
      expect(existsSync(join(root, 'export', 'secret.zip'))).toBe(false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
