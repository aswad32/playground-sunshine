export const MAX_JSON_LINES_BYTES = 1024 * 1024
export const MAX_JSON_LINES_DIAGNOSTICS = 100
export const MAX_JSON_LINES_KEYS = 50
const MAX_KEY_LENGTH = 120

export type RecordKind = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'
export type LineDiagnostic = { line: number; reason: 'Blank line' | 'Invalid JSON' }
export interface RecordStructure {
  line: number
  kind: RecordKind
  keyCount: number | null
  keys: string[]
}
export interface Inspection {
  total: number
  parsed: number
  invalid: number
  kinds: Record<RecordKind, number>
  diagnostics: LineDiagnostic[]
  first: RecordStructure | null
  last: RecordStructure | null
}
export type InspectionResult = { result: Inspection; error: null } | { result: null; error: string }
export type DecodeResult = { text: string; error: null } | { text: null; error: string }

export const SIZE_ERROR = 'Input exceeds the 1 MiB limit.'
const BOM_ERROR = 'JSON Lines must not start with a byte order mark (BOM).'

/** Decode the original bytes without silently stripping a BOM or repairing invalid UTF-8. */
export function decodeJsonLines(bytes: Uint8Array): DecodeResult {
  if (bytes.byteLength > MAX_JSON_LINES_BYTES) return { text: null, error: SIZE_ERROR }
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return { text: null, error: BOM_ERROR }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), error: null }
  } catch {
    return { text: null, error: 'File is not valid UTF-8.' }
  }
}

function kindOf(value: unknown): RecordKind {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value as 'object' | 'string' | 'number' | 'boolean'
}

function structureOf(value: unknown, line: number, kind: RecordKind): RecordStructure {
  const keys = kind === 'object' ? Object.keys(value as object) : null
  return {
    line, kind, keyCount: keys?.length ?? null,
    keys: keys?.slice(0, MAX_JSON_LINES_KEYS).map(key =>
      JSON.stringify(key.length > MAX_KEY_LENGTH ? key.slice(0, MAX_KEY_LENGTH) : key) + (key.length > MAX_KEY_LENGTH ? '…' : ''),
    ) ?? [],
  }
}

/** Parse independently by physical LF-delimited line. Do not retain record values. */
export function inspectJsonLines(text: string): InspectionResult {
  // A character-count precheck avoids allocating a large encoded buffer.
  if (text.length > MAX_JSON_LINES_BYTES || new TextEncoder().encode(text).byteLength > MAX_JSON_LINES_BYTES) {
    return { result: null, error: SIZE_ERROR }
  }
  if (text.startsWith('\uFEFF')) return { result: null, error: BOM_ERROR }
  const result: Inspection = {
    total: 0, parsed: 0, invalid: 0,
    kinds: { object: 0, array: 0, string: 0, number: 0, boolean: 0, null: 0 },
    diagnostics: [], first: null, last: null,
  }
  if (text === '') return { result, error: null }
  const lines = text.split('\n')
  // A final line terminator is optional and is not an additional blank record.
  if (text.endsWith('\n')) lines.pop()
  result.total = lines.length
  let lastParsed: { value: unknown; line: number; kind: RecordKind } | null = null
  for (const [index, entry] of lines.entries()) {
    const line = index + 1
    const recordError = (reason: LineDiagnostic['reason']) => {
      result.invalid++
      if (result.diagnostics.length < MAX_JSON_LINES_DIAGNOSTICS) result.diagnostics.push({ line, reason })
    }
    if (/^[\t\r ]*$/.test(entry)) {
      recordError('Blank line')
      continue
    }
    let value: unknown
    try {
      value = JSON.parse(entry)
    } catch {
      // Native SyntaxError text can include user-submitted values. Never retain it.
      recordError('Invalid JSON')
      continue
    }
    const kind = kindOf(value)
    result.parsed++
    result.kinds[kind]++
    result.first ??= structureOf(value, line, kind)
    lastParsed = { value, line, kind }
  }
  if (lastParsed) result.last = structureOf(lastParsed.value, lastParsed.line, lastParsed.kind)
  return { result, error: null }
}

/** Copyable counts and fixed diagnostics only — no source values, filenames or keys. */
export function inspectionSummary(result: Inspection): string {
  const lines = [
    'JSON Lines syntax inspection',
    `Physical lines: ${result.total}`,
    `Parsed as JSON: ${result.parsed}`,
    `Invalid lines: ${result.invalid}`,
    ...Object.entries(result.kinds).map(([kind, count]) => `${kind}: ${count}`),
    ...(result.first ? [`First parsed record: line ${result.first.line} (${result.first.kind})`] : []),
    ...(result.last ? [`Last parsed record: line ${result.last.line} (${result.last.kind})`] : []),
    ...result.diagnostics.map(({ line, reason }) => `Line ${line}: ${reason}`),
    ...(result.invalid > result.diagnostics.length ? [`${result.invalid - result.diagnostics.length} more invalid lines omitted.`] : []),
    'Checks JSON syntax and counts, not schema, duplicate keys or training suitability.',
  ]
  return lines.join('\n')
}
