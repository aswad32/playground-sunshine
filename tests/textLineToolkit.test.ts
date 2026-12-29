import { describe, expect, it } from 'vitest'
import { cleanLines, MAX_LINE_INPUT_LENGTH, type LineOptions } from '../app/utils/textLineToolkit'

const defaults: LineOptions = { trim: false, removeBlank: false, deduplicate: false, sort: 'none' }
const sample = '  label B \r\n\r\nlabel A\r\nlabel B\r\nLABEL B'
const run = (input: string, options: Partial<LineOptions> = {}) => cleanLines(input, { ...defaults, ...options })

describe('Text Line Toolkit', () => {
  it('normalizes line endings without default cleanup', () => {
    expect(run(sample)).toEqual({ output: sample.replace(/\r\n/g, '\n'), before: 5, after: 5 })
    expect(run('a\rb\r\n')).toEqual({ output: 'a\nb\n', before: 2, after: 2 })
  })
  it('combines trim, blank removal and exact dedupe in order', () => {
    expect(run(sample, { trim: true, removeBlank: true, deduplicate: true })).toEqual({ output: 'label B\nlabel A\nLABEL B', before: 5, after: 3 })
  })
  it('deduplication alone preserves distinct spaces, blanks and case', () => {
    expect(run(sample + '\r\nlabel B', { deduplicate: true })).toEqual({ output: sample.replace(/\r\n/g, '\n'), before: 6, after: 5 })
  })
  it('removes whitespace-only lines independently without trimming retained lines', () => {
    expect(run(' a \n \t\n b ', { removeBlank: true })).toEqual({ output: ' a \n b ', before: 3, after: 2 })
  })
  it('uses case-sensitive UTF-16 lexical ordering', () => {
    expect(run('é\na\nA\n10\n2', { sort: 'asc' })?.output).toBe('10\n2\nA\na\né')
    expect(run('é\na\nA\n10\n2', { sort: 'desc' })?.output).toBe('é\na\nA\n2\n10')
  })
  it('counts empty input and terminal separators consistently', () => {
    expect(run('')).toEqual({ output: '', before: 0, after: 0 })
    expect(run('\n')).toEqual({ output: '\n', before: 1, after: 1 })
    expect(run('a\n\n')).toEqual({ output: 'a\n\n', before: 2, after: 2 })
    expect(run('a\n\n', { removeBlank: true })).toEqual({ output: 'a\n', before: 2, after: 1 })
    expect(run(' \n\n', { removeBlank: true })).toEqual({ output: '', before: 2, after: 0 })
    expect(run('\na', { sort: 'desc' })).toEqual({ output: 'a\n\n', before: 2, after: 2 })
  })
  it('enforces the limit before transformation and retains Unicode', () => {
    expect(run('字😀\n字😀', { deduplicate: true })?.output).toBe('字😀')
    expect(run('x'.repeat(MAX_LINE_INPUT_LENGTH))?.after).toBe(1)
    expect(run('x'.repeat(MAX_LINE_INPUT_LENGTH + 1))).toBeNull()
  })
})
