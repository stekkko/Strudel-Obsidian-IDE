import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const projectRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
export const buildDirectory = path.join(projectRoot, 'build')
export const releaseDirectory = path.join(projectRoot, '.release', 'strudel-repl')
export const buildAllowlist = ['main.js', 'styles.css']
export const releaseAllowlist = ['main.js', 'manifest.json', 'styles.css']
export const maximumMainBytes = Math.floor(2.75 * 1024 * 1024)

export async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(projectRoot, relativePath), 'utf8'))
}

export async function listFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const relativePath = path.posix.join(prefix, entry.name)
    const absolutePath = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...(await listFiles(absolutePath, relativePath)))
    else if (entry.isFile()) files.push(relativePath)
    else files.push(`${relativePath} (unsupported filesystem entry)`)
  }

  return files.sort()
}

export function assertExactFiles(actual, expected, label) {
  const normalizedActual = [...actual].sort()
  const normalizedExpected = [...expected].sort()
  if (JSON.stringify(normalizedActual) !== JSON.stringify(normalizedExpected)) {
    throw new Error(
      `${label} must contain exactly ${normalizedExpected.join(', ')}; found ${normalizedActual.join(', ') || 'nothing'}`
    )
  }
}

export async function sha256(filePath) {
  const content = await readFile(filePath)
  return createHash('sha256').update(content).digest('hex')
}

export async function assertNonEmpty(filePath) {
  const fileStats = await stat(filePath)
  if (!fileStats.isFile() || fileStats.size === 0) {
    throw new Error(`${filePath} must be a non-empty regular file`)
  }
  return fileStats
}
