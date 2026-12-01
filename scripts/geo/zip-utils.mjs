import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import yauzl from 'yauzl'

function openZip(path) {
  return new Promise((resolve, reject) => {
    yauzl.open(path, { lazyEntries: true, validateEntrySizes: true }, (error, zip) => {
      if (error) reject(error)
      else resolve(zip)
    })
  })
}

function openEntryStream(zip, entry) {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error) reject(error)
      else resolve(stream)
    })
  })
}

export async function withZipEntry(path, predicate, callback) {
  const zip = await openZip(path)
  try {
    const entry = await new Promise((resolve, reject) => {
      zip.once('error', reject)
      zip.on('entry', (candidate) => {
        if (predicate(candidate.fileName)) resolve(candidate)
        else zip.readEntry()
      })
      zip.once('end', () => reject(new Error(`No matching ZIP entry in ${path}`)))
      zip.readEntry()
    })
    const stream = await openEntryStream(zip, entry)
    return await callback(stream, entry)
  } finally {
    zip.close()
  }
}

export async function* zipLines(path, predicate = (name) => name.endsWith('.txt')) {
  const zip = await openZip(path)
  try {
    const entry = await new Promise((resolve, reject) => {
      zip.once('error', reject)
      zip.on('entry', (candidate) => {
        if (predicate(candidate.fileName)) resolve(candidate)
        else zip.readEntry()
      })
      zip.once('end', () => reject(new Error(`No text ZIP entry in ${path}`)))
      zip.readEntry()
    })
    const stream = await openEntryStream(zip, entry)
    const decoder = new TextDecoder('utf-8', { fatal: true })
    let buffer = ''
    for await (const chunk of stream) {
      buffer += decoder.decode(chunk, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) yield line.endsWith('\r') ? line.slice(0, -1) : line
    }
    buffer += decoder.decode()
    if (buffer) yield buffer.endsWith('\r') ? buffer.slice(0, -1) : buffer
  } finally {
    zip.close()
  }
}

export async function extractZip(path, destination) {
  await mkdir(destination, { recursive: true })
  const zip = await openZip(path)
  const written = []
  try {
    await new Promise((resolve, reject) => {
      zip.once('error', reject)
      zip.on('entry', (entry) => {
        if (entry.fileName.endsWith('/')) {
          zip.readEntry()
          return
        }
        const name = basename(entry.fileName)
        if (name !== entry.fileName || name.startsWith('.')) {
          reject(new Error(`Unsafe ZIP entry: ${entry.fileName}`))
          return
        }
        zip.openReadStream(entry, (error, stream) => {
          if (error) {
            reject(error)
            return
          }
          const output = join(destination, name)
          pipeline(stream, createWriteStream(output)).then(() => {
            written.push(output)
            zip.readEntry()
          }, reject)
        })
      })
      zip.once('end', resolve)
      zip.readEntry()
    })
  } finally {
    zip.close()
  }
  return written
}
