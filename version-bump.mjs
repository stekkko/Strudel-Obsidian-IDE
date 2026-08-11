import { readFileSync, writeFileSync } from 'node:fs'

const targetVersion = process.env.npm_package_version
if (!targetVersion || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(targetVersion)) {
  throw new Error('npm_package_version must be a valid semantic version')
}

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'))
const { minAppVersion } = manifest
manifest.version = targetVersion
writeFileSync('manifest.json', `${JSON.stringify(manifest, null, '\t')}\n`)

// Obsidian only needs a new compatibility boundary when minAppVersion changes.
const versions = JSON.parse(readFileSync('versions.json', 'utf8'))
const latestMinimum = Object.values(versions).at(-1)
if (latestMinimum !== minAppVersion) {
  versions[targetVersion] = minAppVersion
  writeFileSync('versions.json', `${JSON.stringify(versions, null, '\t')}\n`)
}
