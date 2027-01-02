import { describe, it, expect } from 'vitest'
import { csvToJson, jsonToCsv } from '../app/utils/csvJsonConverter'

describe('csvToJson', () => {
  it('converts a simple CSV with header to JSON array', () => {
    const input = 'name,age\nAlice,30\nBob,25'
    const { output, error } = csvToJson(input)
    expect(error).toBeNull()
    const parsed = JSON.parse(output)
    expect(parsed).toEqual([
      { name: 'Alice', age: '30' },
      { name: 'Bob', age: '25' },
    ])
  })

  it('handles quoted fields containing commas', () => {
    const input = 'name,city\nAlice,"London, UK"\nBob,"Paris, France"'
    const { output, error } = csvToJson(input)
    expect(error).toBeNull()
    const parsed = JSON.parse(output)
    expect(parsed[0].city).toBe('London, UK')
    expect(parsed[1].city).toBe('Paris, France')
  })

  it('fills missing fields with empty string', () => {
    const input = 'name,age,city\nAlice,30\nBob,25,Paris'
    const { output, error } = csvToJson(input)
    expect(error).toBeNull()
    const parsed = JSON.parse(output)
    expect(parsed[0].city).toBe('')
  })

  it('rejects extra fields even when other parsed rows are valid', () => {
    const input = 'sku,title\n0007,Album,PRIVATE_FIXTURE\n0008,Other'
    const { output, error } = csvToJson(input)
    expect(output).toBe('')
    expect(error).toContain('more fields than the header in data record 1')
    expect(error).not.toContain('PRIVATE_FIXTURE')
  })

  it('rejects extra fields following a multiline quoted record', () => {
    const { output, error } = csvToJson('sku,title\n0007,"Album\nLive"\n0008,Other,EXTRA')
    expect(output).toBe('')
    expect(error).toContain('data record 2')
  })

  it.each([
    'sku,title\n0007,"Album\n0008,PRIVATE_FIXTURE',
    'sku,title\n0007,"Album"x\n0008,PRIVATE_FIXTURE',
  ])('rejects malformed quotes rather than absorbing later records', (input) => {
    const { output, error } = csvToJson(input)
    expect(output).toBe('')
    expect(error).toContain('malformed quoted fields')
    expect(error).toMatch(/parser record \d+/)
    expect(error).not.toContain('PRIVATE_FIXTURE')
  })

  it('retains valid quoted commas, newlines, escaped quotes and zero-prefixed identifiers', () => {
    const { output, error } = csvToJson('sku,title\n0007,"Album, ""Live""\nEncore"\n0008,Other')
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual([
      { sku: '0007', title: 'Album, "Live"\nEncore' },
      { sku: '0008', title: 'Other' },
    ])
  })

  it('accepts a valid one-column CSV despite a delimiter-detection warning', () => {
    const { output, error } = csvToJson('sku\n0007\n0008')
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual([{ sku: '0007' }, { sku: '0008' }])
  })

  it('returns empty output for empty input', () => {
    const { output, error } = csvToJson('')
    expect(output).toBe('')
    expect(error).toBeNull()
  })

  it('returns empty output for whitespace-only input', () => {
    const { output, error } = csvToJson('   ')
    expect(output).toBe('')
    expect(error).toBeNull()
  })
})

describe('jsonToCsv', () => {
  it('converts a JSON array of objects to CSV with header row', () => {
    const input = JSON.stringify([
      { name: 'Alice', age: 30 },
      { name: 'Bob', age: 25 },
    ])
    const { output, error } = jsonToCsv(input)
    expect(error).toBeNull()
    const lines = output.trim().split(/\r?\n/)
    expect(lines[0]).toBe('name,age')
    expect(lines[1]).toContain('Alice')
    expect(lines[2]).toContain('Bob')
  })

  it('preserves fields introduced by later rows and empty cells for missing or null values', () => {
    const { output, error } = jsonToCsv('[{"name":"Alice"},{"name":"Bob","city":"Paris"},{"city":null,"name":"Carol"}]')
    expect(error).toBeNull()
    expect(output).toBe('name,city\r\nAlice,\r\nBob,Paris\r\nCarol,')
  })

  it('serializes nested values as JSON inside correctly escaped CSV cells', () => {
    const { output, error } = jsonToCsv('[{"metadata":{"nested":true},"tags":["a","b"],"active":false,"count":0}]')
    expect(error).toBeNull()
    expect(output).toBe('metadata,tags,active,count\r\n"{""nested"":true}","[""a"",""b""]",false,0')
  })

  it('quotes commas, quotes, and newlines in later fields', () => {
    const { output, error } = jsonToCsv(JSON.stringify([{ name: 'Alice' }, { name: 'Bob', note: 'Hello, "world"\nNext line' }]))
    expect(error).toBeNull()
    expect(output).toBe('name,note\r\nAlice,\r\nBob,"Hello, ""world""\nNext line"')
  })

  it('does not emit inherited properties for absent fields', () => {
    const { output, error } = jsonToCsv('[{"__proto__":"safe","constructor":"first","toString":"text"},{"name":"Bob"}]')
    expect(error).toBeNull()
    expect(output).toBe('__proto__,constructor,toString,name\r\nsafe,first,text,\r\n,,,Bob')
  })

  it.each(['[null]', '[1]', '[true]', '["text"]', '[[]]', '[{"name":"Alice"},null]'])(
    'rejects non-object rows without partial output: %s',
    (input) => {
      const { output, error } = jsonToCsv(input)
      expect(output).toBe('')
      expect(error).toContain('must be an object')
    },
  )

  it('rejects rows with no fields when there are no CSV columns', () => {
    const { output, error } = jsonToCsv('[{},{}]')
    expect(output).toBe('')
    expect(error).toContain('at least one field')
  })

  it('returns error for invalid JSON', () => {
    const { error } = jsonToCsv('{not valid')
    expect(error).not.toBeNull()
    expect(error).toContain('valid JSON')
  })

  it('returns error when JSON is not an array', () => {
    const { error } = jsonToCsv('{"name":"Alice"}')
    expect(error).not.toBeNull()
    expect(error).toContain('array')
  })

  it('returns empty output for empty JSON array', () => {
    const { output, error } = jsonToCsv('[]')
    expect(output).toBe('')
    expect(error).toBeNull()
  })

  it('returns empty output for empty input', () => {
    const { output, error } = jsonToCsv('')
    expect(output).toBe('')
    expect(error).toBeNull()
  })

  it('round-trip: CSV → JSON → CSV preserves data', () => {
    const original = 'name,age\nAlice,30\nBob,25'
    const { output: jsonOutput } = csvToJson(original)
    const { output: csvOutput, error } = jsonToCsv(jsonOutput)
    expect(error).toBeNull()
    const lines = csvOutput.trim().split(/\r?\n/)
    expect(lines[0]).toBe('name,age')
    expect(lines).toHaveLength(3)
  })
})
