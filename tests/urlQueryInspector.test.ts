import { describe, expect, it } from 'vitest'
import { inspectQuery, MAX_QUERY_INPUT_LENGTH, MAX_QUERY_PAIRS } from '../app/utils/urlQueryInspector'

describe('inspectQuery', () => {
  it('preserves ordered duplicates, empty values and form semantics; excludes fragment', () => {
    expect(inspectQuery('https://example.test/shop?edition=silver&edition=black&format=&flag&q=Kuala+Lumpur&symbol=%2B&caption=%26%3D#info?skip=x')).toEqual({
      status: 'success',
      pairs: [
        { name: 'edition', value: 'silver' }, { name: 'edition', value: 'black' },
        { name: 'format', value: '' }, { name: 'flag', value: '' },
        { name: 'q', value: 'Kuala Lumpur' }, { name: 'symbol', value: '+' },
        { name: 'caption', value: '&=' },
      ],
    })
  })
  it('keeps empty names and splits on first equals; ignores only empty segments', () => {
    expect(inspectQuery('http://example.test/?&&=value&=&key=a=b&&')).toEqual({
      status: 'success', pairs: [{ name: '', value: 'value' }, { name: '', value: '' }, { name: 'key', value: 'a=b' }],
    })
  })
  it('decodes Unicode correctly and does not recursively decode', () => {
    expect(inspectQuery('https://example.test/?%E5%AD%97=%F0%9F%98%80&raw=é&literal=%252B')).toEqual({
      status: 'success', pairs: [{ name: '字', value: '😀' }, { name: 'raw', value: 'é' }, { name: 'literal', value: '%2B' }],
    })
  })
  it('excludes URL components and allows a valid empty query', () => {
    for (const input of ['https://name:password@example.test/path#fragment?x=y', 'https://example.test/?', 'https://example.test/?&&']) {
      expect(inspectQuery(input)).toEqual({ status: 'success', pairs: [] })
    }
    expect(inspectQuery('https://name:password@example.test/private?x=y#hidden')).toEqual({ status: 'success', pairs: [{ name: 'x', value: 'y' }] })
    expect(inspectQuery('  ')).toEqual({ status: 'empty' })
  })
  it.each(['?x=%ZZ', '?x=%FF', '?x=%E2%82', '?%GG=value', '?ok=1&x=%'])('rejects malformed query %s atomically', (query) => {
    const result = inspectQuery('https://example.test/' + query)
    expect(result).toEqual({ status: 'error', message: 'Query contains malformed percent escapes or invalid UTF-8. No decoded result is available.' })
  })
  it.each(['example.test?x=1', '//example.test/?x=1', 'file:///tmp?x=1', 'https:///example.test', 'https://example.test/?x=two words', 'https://example.test/?x=one\ttwo', 'https://[invalid]'])('rejects unsuitable input without echo: %s', (input) => {
    expect(inspectQuery(input)).toMatchObject({ status: 'error' })
  })
  it('bounds input and pair count before decoding', () => {
    expect(inspectQuery('a'.repeat(MAX_QUERY_INPUT_LENGTH + 1))).toMatchObject({ status: 'error' })
    expect(inspectQuery('https://example.test/?' + Array(MAX_QUERY_PAIRS + 1).fill('a=b').join('&'))).toMatchObject({ status: 'error' })
    const result = inspectQuery('https://example.test/?' + Array(MAX_QUERY_PAIRS).fill('a=b').join('&'))
    expect(result.status === 'success' && result.pairs.length).toBe(MAX_QUERY_PAIRS)
  })
})
