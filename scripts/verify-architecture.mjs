import { builtinModules } from 'node:module'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { buildDirectory, listFiles, projectRoot } from './release-utils.mjs'

const sourceDirectory = path.join(projectRoot, 'src')
const sourceFiles = (await listFiles(sourceDirectory)).filter((file) =>
  /\.(?:[cm]?js|tsx?|vue)$/u.test(file)
)
const nodeModules = new Set(builtinModules.map((name) => name.replace(/^node:/u, '')))
const importPattern = /(?:\bfrom\s*|\bimport\s*\(|\brequire\s*\()\s*['"]([^'"]+)['"]/gu
const remoteCodePatterns = [
  [/\bimport\s*\(\s*['"]https?:\/\//gu, 'remote dynamic import'],
  [/<script\b[^>]*\bsrc\s*=\s*['"]https?:\/\//giu, 'remote script tag'],
  [/\b(?:eval|Function)\s*\(\s*(?:await\s+)?fetch\s*\(/gu, 'downloaded code evaluation'],
]

const violations = []
for (const relativePath of sourceFiles) {
  const content = await readFile(path.join(sourceDirectory, relativePath), 'utf8')

  for (const match of content.matchAll(importPattern)) {
    const specifier = match[1]
    const bareSpecifier = specifier.replace(/^node:/u, '').split('/')[0]
    if (
      specifier === 'electron' ||
      specifier.startsWith('node:') ||
      nodeModules.has(bareSpecifier)
    ) {
      violations.push(`${relativePath}: product import of ${specifier}`)
    }
  }

  for (const [pattern, label] of remoteCodePatterns) {
    if (pattern.test(content)) violations.push(`${relativePath}: ${label}`)
    pattern.lastIndex = 0
  }
}

const bundlePath = path.join(buildDirectory, 'main.js')
const bundle = await readFile(bundlePath, 'utf8')
for (const match of bundle.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/gu)) {
  const specifier = match[1]
  const bareSpecifier = specifier.replace(/^node:/u, '').split('/')[0]
  if (specifier === 'electron' || specifier.startsWith('node:') || nodeModules.has(bareSpecifier)) {
    violations.push(`build/main.js: bundled runtime require of ${specifier}`)
  }
}

if (violations.length > 0) {
  throw new Error(`Architecture policy violations:\n- ${violations.join('\n- ')}`)
}

console.log(
  `Verified ${sourceFiles.length} product source files: no Node/Electron imports or remote executable code.`
)
