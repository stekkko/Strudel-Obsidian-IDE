import path from 'node:path'

import {
  assertExactFiles,
  listFiles,
  readJson,
  releaseAllowlist,
  releaseDirectory,
} from './release-utils.mjs'

const [packageJson, manifest, versions] = await Promise.all([
  readJson('package.json'),
  readJson('manifest.json'),
  readJson('versions.json'),
])

const semver = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u
const appVersion = /^\d+\.\d+\.\d+$/u
if (!semver.test(packageJson.version))
  throw new Error(`Invalid package version: ${packageJson.version}`)
if (packageJson.version !== manifest.version) {
  throw new Error(`Version mismatch: package ${packageJson.version}, manifest ${manifest.version}`)
}
if (manifest.id !== 'strudel-repl') throw new Error(`Unexpected plugin id: ${manifest.id}`)
if (!appVersion.test(manifest.minAppVersion)) {
  throw new Error(`Invalid minAppVersion: ${manifest.minAppVersion}`)
}
if (manifest.isDesktopOnly !== false) throw new Error('Manifest must declare isDesktopOnly: false')
if (packageJson.private !== true)
  throw new Error('package.json must remain private to prevent npm publication')

for (const [pluginVersion, minimumAppVersion] of Object.entries(versions)) {
  if (!semver.test(pluginVersion) || !appVersion.test(minimumAppVersion)) {
    throw new Error(`Invalid versions.json boundary: ${pluginVersion}: ${minimumAppVersion}`)
  }
}

const tagIndex = process.argv.indexOf('--tag')
if (tagIndex >= 0) {
  const tag = process.argv[tagIndex + 1]
  if (tag !== packageJson.version) {
    throw new Error(
      `Release tag must be exactly ${packageJson.version} (without a v prefix); received ${tag ?? 'nothing'}`
    )
  }
}

const packagedFiles = await listFiles(releaseDirectory)
assertExactFiles(
  packagedFiles,
  releaseAllowlist,
  `${path.relative(process.cwd(), releaseDirectory)}/`
)
console.log(
  `Release ${packageJson.version} is internally consistent and contains the exact Obsidian artifact set.`
)
