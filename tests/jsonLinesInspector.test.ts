import { describe, expect, it } from 'vitest'
import { decodeJsonLines, inspectJsonLines, inspectionSummary, MAX_JSON_LINES_BYTES, MAX_JSON_LINES_DIAGNOSTICS, MAX_JSON_LINES_KEYS, SIZE_ERROR } from '../app/utils/jsonLinesInspector'

function inspect(text: string) {
  const response = inspectJsonLines(text)
  expect(response.error).toBeNull()
  return response.result!
}

describe('inspectJsonLines', () => {
  it('counts physical lines including blank and malformed records without leaking values', () => {
    const marker = 'SYNTHETIC_PRIVATE_SENTINEL'
    const result = inspect(`{"firstKey":"${marker}"}\r\nnull\r\n\r\n{"oops":${marker}}\r\n{"lastKey":"escaped\\nnewline"}\r\n`)
    expect(result).toMatchObject({ total: 5, parsed: 3, invalid: 2, kinds: { object: 2, null: 1 }, first: { line: 1, kind: 'object', keyCount: 1, keys: ['"firstKey"'] }, last: { line: 5, kind: 'object', keyCount: 1, keys: ['"lastKey"'] } })
    expect(result.diagnostics).toEqual([{ line: 3, reason: 'Blank line' }, { line: 4, reason: 'Invalid JSON' }])
    expect(JSON.stringify(result)).not.toContain(marker)
    const summary = inspectionSummary(result)
    for (const value of [marker, 'firstKey', 'lastKey', 'escaped']) expect(summary).not.toContain(value)
    expect(summary).toContain('Line 4: Invalid JSON')
  })
  it('accepts every JSON value kind and a final record without a terminator', () => {
    const result = inspect('{}\n[]\n"hello"\n-1.25e3\ntrue\nfalse\nnull')
    expect(result.kinds).toEqual({ object: 1, array: 1, string: 1, number: 1, boolean: 2, null: 1 })
    expect(result.total).toBe(7)
    expect(result.parsed).toBe(7)
    expect(result.last).toMatchObject({ line: 7, kind: 'null', keyCount: null, keys: [] })
  })
  it.each([['', 0, 0], ['\n', 1, 1], ['\r\n', 1, 1], ['{}\n', 1, 0], ['{}\n\n', 2, 1], ['\n{}', 2, 1]])('handles final newline and empty lines for %j', (value, total, invalid) => {
    expect(inspect(value)).toMatchObject({ total, invalid })
  })
  it('does not trim non-JSON whitespace into a valid record', () => {
    expect(inspect('\u00a0\n\t \r\n{}\t ').diagnostics).toEqual([{ line: 1, reason: 'Invalid JSON' }, { line: 2, reason: 'Blank line' }])
  })
  it('retains no first or last record when all records fail', () => {
    expect(inspect('invalid\n ')).toMatchObject({ parsed: 0, invalid: 2, first: null, last: null })
  })
  it('caps diagnostics while counting all invalid lines', () => {
    const result = inspect('x\n'.repeat(MAX_JSON_LINES_DIAGNOSTICS + 10))
    expect(result.invalid).toBe(MAX_JSON_LINES_DIAGNOSTICS + 10)
    expect(result.diagnostics).toHaveLength(MAX_JSON_LINES_DIAGNOSTICS)
    expect(inspectionSummary(result)).toContain('10 more invalid lines omitted.')
  })
  it('bounds object key preview and respects ordinary JSON.parse duplicate-member behavior', () => {
    const record = Object.fromEntries(Array.from({ length: MAX_JSON_LINES_KEYS + 1 }, (_, index) => [`field${index}`, 'private-value']))
    const result = inspect(JSON.stringify(record) + '\n{"dup":1,"dup":2,"' + 'k'.repeat(200) + '":0}')
    expect(result.first?.keyCount).toBe(MAX_JSON_LINES_KEYS + 1)
    expect(result.first?.keys).toHaveLength(MAX_JSON_LINES_KEYS)
    expect(result.last?.keyCount).toBe(2)
    expect(result.last?.keys[1]).toHaveLength(123)
    expect(JSON.stringify(result)).not.toContain('private-value')
  })
  it('rejects leading BOM and does not reject a literal replacement character', () => {
    expect(inspectJsonLines('\uFEFF{}')).toEqual({ result: null, error: expect.stringContaining('BOM') })
    expect(inspect('"�(é"').parsed).toBe(1)
  })
  it('bounds both ASCII and multibyte text by UTF-8 size', () => {
    expect(inspectJsonLines('a'.repeat(MAX_JSON_LINES_BYTES + 1))).toEqual({ result: null, error: SIZE_ERROR })
    expect(inspectJsonLines('é'.repeat(MAX_JSON_LINES_BYTES / 2 + 1))).toEqual({ result: null, error: SIZE_ERROR })
    expect(inspect('"' + 'a'.repeat(MAX_JSON_LINES_BYTES - 2) + '"').parsed).toBe(1)
  })
})

describe('decodeJsonLines', () => {
  it('rejects malformed UTF-8 at byte level, not as a repaired parsed row', () => {
    expect(decodeJsonLines(Uint8Array.of(0x22, 0xc3, 0x28, 0x22, 0x0a))).toEqual({ text: null, error: 'File is not valid UTF-8.' })
  })
  it('rejects UTF-8 BOM before decoding', () => {
    expect(decodeJsonLines(Uint8Array.of(0xef, 0xbb, 0xbf, 0x7b, 0x7d))).toEqual({ text: null, error: expect.stringContaining('BOM') })
  })
  it('retains valid U+FFFD and non-ASCII data', () => {
    expect(decodeJsonLines(new TextEncoder().encode('"�(é"\n'))).toEqual({ text: '"�(é"\n', error: null })
  })
  it('rejects oversize bytes and accepts empty file', () => {
    expect(decodeJsonLines(new Uint8Array(MAX_JSON_LINES_BYTES + 1))).toEqual({ text: null, error: SIZE_ERROR })
    expect(decodeJsonLines(new Uint8Array(0))).toEqual({ text: '', error: null })
  })
})
