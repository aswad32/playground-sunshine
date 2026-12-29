export const MAX_LINE_INPUT_LENGTH = 100_000

export interface LineOptions {
  trim: boolean
  removeBlank: boolean
  deduplicate: boolean
  sort: 'none' | 'asc' | 'desc'
}

export interface LineResult {
  output: string
  before: number
  after: number
}

export function cleanLines(input: string, options: LineOptions): LineResult | null {
  if (input.length > MAX_LINE_INPUT_LENGTH) return null
  if (!input) return { output: '', before: 0, after: 0 }

  const normalized = input.replace(/\r\n?/g, '\n')
  const terminated = normalized.endsWith('\n')
  let lines = normalized.split('\n')
  // One terminal line break terminates the last line, rather than adding another.
  if (terminated) lines.pop()
  const before = lines.length
  if (options.trim) lines = lines.map(line => line.trim())
  if (options.removeBlank) lines = lines.filter(line => line.trim() !== '')
  if (options.deduplicate) lines = [...new Set(lines)]
  if (options.sort !== 'none') {
    const direction = options.sort === 'asc' ? 1 : -1
    lines.sort((a, b) => direction * (a < b ? -1 : a > b ? 1 : 0))
  }
  // Preserve a terminal LF, including when the last retained line is empty.
  const output = lines.length
    ? lines.join('\n') + (terminated || lines[lines.length - 1] === '' ? '\n' : '')
    : ''
  return { output, before, after: lines.length }
}
