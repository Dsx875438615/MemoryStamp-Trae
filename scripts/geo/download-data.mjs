import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { finished, pipeline } from 'node:stream/promises'
import { SOURCE_FILES } from './sources.mjs'

const args = process.argv.slice(2)
function argument(name, fallback) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const sourceDir = resolve(argument('--source-dir', '.geo-cache'))
const jobs = Number(argument('--jobs', '8'))
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 16) throw new Error('--jobs must be an integer from 1 to 16')
const force = args.includes('--force')
await mkdir(sourceDir, { recursive: true })

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

function headers(path) {
  if (!existsSync(path)) return {}
  const text = readFileSync(path, 'utf8')
  const result = {}
  for (const line of text.split(/\r?\n/)) {
    const index = line.indexOf(':')
    if (index > 0) result[line.slice(0, index).trim().toLowerCase()] = line.slice(index + 1).trim()
  }
  return result
}

function runCurl(args, label) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('curl', args, { stdio: ['ignore', 'inherit', 'inherit'] })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolvePromise()
      else reject(new Error(`curl failed for ${label} with code ${code ?? 'unknown'} signal ${signal ?? 'none'}`))
    })
  })
}

async function fileSize(path) {
  return existsSync(path) ? (await stat(path)).size : 0
}

async function downloadLargeFile(source, destination, headerPath) {
  const partial = `${destination}.part`
  const chunkDir = join(sourceDir, 'chunks', source.name)
  if (force) {
    await rm(partial, { force: true })
    await rm(chunkDir, { recursive: true, force: true })
  }
  const previous = headers(headerPath)
  const head = spawnSync('curl', [
    '-fSLI', '--silent', '--show-error', '--connect-timeout', '20', '--max-time', '60',
    '-D', headerPath, '-o', '/dev/null', source.url,
  ], { stdio: 'inherit' })
  if (head.status !== 0) throw new Error(`HEAD failed for ${source.url} with status ${head.status}`)
  const current = headers(headerPath)
  const expectedBytes = Number(current['content-length'])
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0) throw new Error(`Missing valid Content-Length for ${source.url}`)
  if (await fileSize(partial) > 0 && ((previous.etag && current.etag && previous.etag !== current.etag)
    || (previous['last-modified'] && current['last-modified'] && previous['last-modified'] !== current['last-modified']))) {
    throw new Error(`Partial snapshot differs from upstream for ${source.name}; inspect it or rerun with --force`)
  }
  if (current['accept-ranges']?.toLowerCase() !== 'bytes') throw new Error(`Range downloads are not supported for ${source.url}`)
  const baseBytes = await fileSize(partial)
  if (baseBytes > expectedBytes) throw new Error(`Partial file exceeds upstream size for ${source.name}`)
  if (baseBytes === expectedBytes) {
    await rename(partial, destination)
    return
  }
  await mkdir(chunkDir, { recursive: true })
  const chunkBytes = 8 * 1024 * 1024
  const ranges = []
  for (let start = baseBytes; start < expectedBytes; start += chunkBytes) {
    const end = Math.min(expectedBytes - 1, start + chunkBytes - 1)
    ranges.push({ start, end, path: join(chunkDir, `${start}-${end}`) })
  }
  let nextRange = 0
  let failure = null
  async function worker() {
    while (!failure && nextRange < ranges.length) {
      const range = ranges[nextRange]
      nextRange += 1
      const expected = range.end - range.start + 1
      if (await fileSize(range.path) === expected) continue
      const temporary = `${range.path}.part`
      await rm(temporary, { force: true })
      console.log(`Downloading ${source.name} bytes ${range.start}-${range.end}`)
      try {
        await runCurl([
          '-fL', '--silent', '--show-error', '--retry', '2', '--connect-timeout', '20', '--max-time', '900',
          '--range', `${range.start}-${range.end}`, '-o', temporary, source.url,
        ], `${source.url} bytes ${range.start}-${range.end}`)
        if (await fileSize(temporary) !== expected) throw new Error(`Range length mismatch for ${source.name} ${range.start}-${range.end}`)
        await rename(temporary, range.path)
        console.log(`Completed ${source.name} bytes ${range.start}-${range.end}`)
      } catch (error) {
        failure = error
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(jobs, ranges.length) }, () => worker()))
  if (failure) throw failure
  for (const range of ranges) {
    if (await fileSize(range.path) !== range.end - range.start + 1) throw new Error(`Missing completed range ${range.start}-${range.end}`)
  }
  const assembled = `${destination}.assembled`
  await rm(assembled, { force: true })
  const output = createWriteStream(assembled, { flags: 'wx' })
  try {
    if (baseBytes > 0) await pipeline(createReadStream(partial), output, { end: false })
    for (const range of ranges) await pipeline(createReadStream(range.path), output, { end: false })
    output.end()
    await finished(output)
  } catch (error) {
    output.destroy()
    throw error
  }
  if (await fileSize(assembled) !== expectedBytes) throw new Error(`Assembled byte count mismatch for ${source.name}`)
  await rename(assembled, destination)
  console.log(`Assembled ${source.name}: ${expectedBytes} bytes from ${ranges.length} resumed ranges`)
}

const manifestPath = join(sourceDir, 'downloads.json')
const previousManifest = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')) : { files: {} }
const records = { ...previousManifest.files }

for (const source of SOURCE_FILES) {
  const destination = join(sourceDir, source.name)
  const headerPath = join(sourceDir, `${source.name}.headers`)
  if (force) await rm(destination, { force: true })
  if (force || !existsSync(destination)) {
    const temporary = `${destination}.part`
    if (force && source.name !== 'alternateNamesV2.zip') await rm(temporary, { force: true })
    const existingBytes = await fileSize(destination)
    if (existingBytes === 0 && (source.name === 'alternateNamesV2.zip' || await fileSize(temporary) > 50 * 1024 * 1024)) {
      await downloadLargeFile(source, destination, headerPath)
    } else if (!existsSync(destination)) {
      await rm(temporary, { force: true })
      console.log(`Downloading ${source.url}`)
      await runCurl([
        '-fL', '--retry', '2', '--connect-timeout', '20', '--max-time', '900',
        '-D', headerPath, '-o', temporary, source.url,
      ], source.url)
      await rename(temporary, destination)
    }
  }
  const header = headers(headerPath)
  const size = await fileSize(destination)
  if (size <= 0) throw new Error(`Downloaded file is empty: ${source.name}`)
  const digest = await sha256(destination)
  records[source.name] = {
    ...source,
    downloadedAtUtc: records[source.name]?.downloadedAtUtc ?? new Date().toISOString(),
    lastModified: header['last-modified'] ?? null,
    etag: header.etag ?? null,
    bytes: size,
    sha256: digest,
  }
  await writeFile(manifestPath, `${JSON.stringify({ schemaVersion: 1, files: records }, null, 2)}\n`)
  console.log(`${source.name}: ${size} bytes sha256=${digest}`)
}

console.log(`Wrote ${manifestPath}`)
