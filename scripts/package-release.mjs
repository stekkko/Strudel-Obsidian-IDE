import { copyFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import {
  assertExactFiles,
  buildDirectory,
  listFiles,
  projectRoot,
  releaseAllowlist,
  releaseDirectory,
  sha256,
} from './release-utils.mjs'
import { verifyBuildArtifacts } from './verify-artifacts.mjs'

await verifyBuildArtifacts()

const expectedParent = path.join(projectRoot, '.release')
if (
  path.dirname(releaseDirectory) !== expectedParent ||
  path.basename(releaseDirectory) !== 'strudel-repl'
) {
  throw new Error(`Refusing to replace unexpected release directory: ${releaseDirectory}`)
}

await rm(releaseDirectory, { force: true, recursive: true })
await mkdir(releaseDirectory, { recursive: true })
await Promise.all([
  copyFile(path.join(buildDirectory, 'main.js'), path.join(releaseDirectory, 'main.js')),
  copyFile(path.join(projectRoot, 'manifest.json'), path.join(releaseDirectory, 'manifest.json')),
  copyFile(path.join(buildDirectory, 'styles.css'), path.join(releaseDirectory, 'styles.css')),
])

const files = await listFiles(releaseDirectory)
assertExactFiles(files, releaseAllowlist, '.release/strudel-repl/')

for (const file of files) {
  console.log(`${await sha256(path.join(releaseDirectory, file))}  ${file}`)
}
console.log(`Packaged exactly ${files.length} release files in .release/strudel-repl/.`)
