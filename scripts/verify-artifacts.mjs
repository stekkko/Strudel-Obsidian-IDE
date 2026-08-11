import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  assertExactFiles,
  assertNonEmpty,
  buildAllowlist,
  buildDirectory,
  listFiles,
  maximumMainBytes,
  projectRoot,
  readJson,
} from './release-utils.mjs'

export async function verifyBuildArtifacts() {
  const files = await listFiles(buildDirectory)
  assertExactFiles(files, buildAllowlist, 'build/')

  const mainPath = path.join(buildDirectory, 'main.js')
  const stylesPath = path.join(buildDirectory, 'styles.css')
  const mainStats = await assertNonEmpty(mainPath)
  await assertNonEmpty(stylesPath)

  if (mainStats.size > maximumMainBytes) {
    throw new Error(
      `build/main.js is ${mainStats.size} bytes; the release limit is ${maximumMainBytes} bytes (2.75 MiB)`
    )
  }

  const [manifest, packageJson, main] = await Promise.all([
    readJson('manifest.json'),
    readJson('package.json'),
    readFile(mainPath, 'utf8'),
  ])
  if (manifest.version !== packageJson.version) {
    throw new Error(
      `Version mismatch: manifest ${manifest.version}, package ${packageJson.version}`
    )
  }

  const forbiddenRuntimeReferences = [
    [/\brequire\s*\(\s*['"]electron['"]\s*\)/u, 'Electron require'],
    [/\brequire\s*\(\s*['"]node:/u, 'node: require'],
    [/\bprocess\.(?:binding|dlopen|mainModule)\b/u, 'privileged process API'],
    [/\b__dirname\b/u, '__dirname'],
    [/\b__filename\b/u, '__filename'],
    [/\/\/[#@]\s*sourceMappingURL=/u, 'source map reference'],
    [/\/assets\//u, 'absolute generated-asset reference'],
    [/\bSharedWorker\b/u, 'SharedWorker reference'],
    [/\bclockworker\b/iu, 'clockworker reference'],
  ]
  for (const [pattern, label] of forbiddenRuntimeReferences) {
    if (pattern.test(main)) throw new Error(`build/main.js contains a forbidden ${label}`)
  }

  console.log(
    `Verified build/main.js (${mainStats.size} of ${maximumMainBytes} bytes) and exact artifact allowlist.`
  )
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  await verifyBuildArtifacts()
}
