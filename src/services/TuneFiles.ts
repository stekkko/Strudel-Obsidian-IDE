export interface SourceRange {
  from: number
  to: number
}

export interface StrudelSourceRequest {
  caret: number
  selection?: SourceRange
}

interface MarkdownLine {
  start: number
  end: number
  next: number
  text: string
}

interface StrudelFence {
  from: number
  to: number
  code: string
}

function markdownLines(markdown: string): MarkdownLine[] {
  const lines: MarkdownLine[] = []
  let start = 0

  while (start <= markdown.length) {
    let end = start
    while (end < markdown.length && markdown[end] !== '\n' && markdown[end] !== '\r') end += 1
    let next = end
    if (markdown[next] === '\r') next += 1
    if (markdown[next] === '\n') next += 1
    lines.push({ start, end, next, text: markdown.slice(start, end) })
    if (next >= markdown.length) break
    start = next
  }

  return lines
}

function openingFence(line: string): { marker: '`' | '~'; length: number } | null {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
  if (!match) return null
  const info = match[2].trim()
  if (!/^strudel(?:\s.*)?$/i.test(info)) return null
  return { marker: match[1][0] as '`' | '~', length: match[1].length }
}

function isClosingFence(line: string, opener: { marker: '`' | '~'; length: number }): boolean {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/)
  return Boolean(match && match[1][0] === opener.marker && match[1].length >= opener.length)
}

function removeStructuralLineBreak(markdown: string, end: number): number {
  if (markdown.slice(Math.max(0, end - 2), end) === '\r\n') return end - 2
  if (end > 0 && (markdown[end - 1] === '\n' || markdown[end - 1] === '\r')) return end - 1
  return end
}

function findStrudelFences(markdown: string): StrudelFence[] {
  const lines = markdownLines(markdown)
  const fences: StrudelFence[] = []

  for (let index = 0; index < lines.length; index += 1) {
    const openerLine = lines[index]
    const opener = openingFence(openerLine.text)
    if (!opener) continue

    for (let closingIndex = index + 1; closingIndex < lines.length; closingIndex += 1) {
      const closingLine = lines[closingIndex]
      if (!isClosingFence(closingLine.text, opener)) continue

      const contentEnd = removeStructuralLineBreak(markdown, closingLine.start)
      fences.push({
        from: openerLine.start,
        to: closingLine.end,
        code: markdown.slice(openerLine.next, contentEnd),
      })
      index = closingIndex
      break
    }
  }

  return fences
}

export function extractStrudelSource(
  markdown: string,
  request: StrudelSourceRequest
): string | null {
  const selection = request.selection
  if (selection && selection.to > selection.from) {
    const from = Math.max(0, Math.min(markdown.length, selection.from))
    const to = Math.max(from, Math.min(markdown.length, selection.to))
    const selected = markdown.slice(from, to)
    if (selected.trim()) {
      const fences = findStrudelFences(selected)
      if (
        fences.length === 1 &&
        selected.slice(0, fences[0].from).trim() === '' &&
        selected.slice(fences[0].to).trim() === ''
      ) {
        return fences[0].code
      }
      return selected
    }
  }

  const caret = Math.max(0, Math.min(markdown.length, request.caret))
  return (
    findStrudelFences(markdown).find((fence) => caret >= fence.from && caret <= fence.to)?.code ??
    null
  )
}

function sanitizeTuneName(name: string): string {
  const withoutExtension = name.replace(/\.strudel$/i, '')
  const withoutControlCharacters = Array.from(withoutExtension, (character) =>
    character.charCodeAt(0) <= 0x1f ? ' ' : character
  ).join('')
  const sanitized = withoutControlCharacters
    .replace(/[\\/:*?"<>|#[\]^]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 80)
  const safeName = sanitized || 'Untitled'
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(safeName) ? `_${safeName}` : safeName
}

export function createUniqueTunePath(
  folder: string,
  requestedName: string,
  exists: (path: string) => boolean
): string {
  const normalizedFolder = folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  const baseName = sanitizeTuneName(requestedName)
  let sequence = 1

  while (true) {
    const suffix = sequence === 1 ? '' : ` ${sequence}`
    const fileName = `${baseName}${suffix}.strudel`
    const path = normalizedFolder ? `${normalizedFolder}/${fileName}` : fileName
    if (!exists(path)) return path
    sequence += 1
  }
}
