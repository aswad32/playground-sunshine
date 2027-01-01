import { describe, it, expect } from 'vitest'
import { formatJson, minifyJson, sortTopLevelKeys } from '../app/utils/jsonFormatter'

describe('formatJson', () => {
  it('formats compact JSON with indentation', () => {
    const { output, error } = formatJson('{"name":"Alice","age":30}')
    expect(error).toBeNull()
    expect(output).toBe('{\n  "name": "Alice",\n  "age": 30\n}')
  })

  it('handles already-formatted JSON', () => {
    const input = '{\n  "key": "value"\n}'
    const { output, error } = formatJson(input)
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual({ key: 'value' })
  })

  it('returns an error for invalid JSON', () => {
    const { output, error } = formatJson('{name: Alice}')
    expect(output).toBe('')
    expect(error).toContain('does not look like valid JSON')
  })

  it('returns empty output for empty input', () => {
    const { output, error } = formatJson('')
    expect(output).toBe('')
    expect(error).toBeNull()
  })

  it('returns empty output for whitespace-only input', () => {
    const { output, error } = formatJson('   ')
    expect(output).toBe('')
    expect(error).toBeNull()
  })
})

describe('minifyJson', () => {
  it('minifies formatted JSON to a single line', () => {
    const input = '{\n  "name": "Alice",\n  "age": 30\n}'
    const { output, error } = minifyJson(input)
    expect(error).toBeNull()
    expect(output).toBe('{"name":"Alice","age":30}')
  })

  it('returns an error for invalid JSON', () => {
    const { output, error } = minifyJson('{bad json}')
    expect(output).toBe('')
    expect(error).toContain('does not look like valid JSON')
  })

  it('returns empty output for empty input', () => {
    const { output, error } = minifyJson('')
    expect(output).toBe('')
    expect(error).toBeNull()
  })
})

describe('sortTopLevelKeys', () => {
  it('sorts object keys alphabetically (case-insensitive)', () => {
    const result = sortTopLevelKeys({ z: 1, a: 2, m: 3 })
    expect(Object.keys(result as object)).toEqual(['a', 'm', 'z'])
  })

  it('returns arrays unchanged', () => {
    expect(sortTopLevelKeys([3, 1, 2])).toEqual([3, 1, 2])
  })

  it('returns null unchanged', () => {
    expect(sortTopLevelKeys(null)).toBeNull()
  })

  it('returns primitive values unchanged', () => {
    expect(sortTopLevelKeys(42)).toBe(42)
    expect(sortTopLevelKeys('hello')).toBe('hello')
  })

  it('sorts mixed-case keys case-insensitively', () => {
    const result = sortTopLevelKeys({ Zebra: 1, apple: 2, Mango: 3 })
    expect(Object.keys(result as object)).toEqual(['apple', 'Mango', 'Zebra'])
  })
})

describe('formatJson with sortKeys option', () => {  it('sorts keys when sortKeys is true', () => {
    const { output, error } = formatJson('{"z":1,"a":2}', { sortKeys: true })
    expect(error).toBeNull()
    expect(Object.keys(JSON.parse(output))).toEqual(['a', 'z'])
  })

  it('does not sort keys when sortKeys is false', () => {
    const { output, error } = formatJson('{"z":1,"a":2}', { sortKeys: false })
    expect(error).toBeNull()
    expect(output).toBeTruthy()
  })

  it('leaves array root unchanged when sortKeys is true', () => {
    const { output, error } = formatJson('[3,1,2]', { sortKeys: true })
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual([3, 1, 2])
  })
})

describe('formatJson relaxed JSON', () => {
  it('formats JSON with unquoted keys', () => {
    const { output, error } = formatJson('[{color: "red", value: "#f00"}]')
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual([{ color: 'red', value: '#f00' }])
  })

  it('formats JSON with trailing commas', () => {
    const { output, error } = formatJson('{"a":1,"b":2,}')
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual({ a: 1, b: 2 })
  })

  it('formats JSON with unquoted keys and trailing commas together', () => {
    const { output, error } = formatJson('{name: "Alice", age: 30,}')
    expect(error).toBeNull()
    expect(JSON.parse(output)).toEqual({ name: 'Alice', age: 30 })
  })

  it('still returns error for truly invalid JSON', () => {
    const { output, error } = formatJson('{{{not valid at all}}}')
    expect(output).toBe('')
    expect(error).toContain('does not look like valid JSON')
  })
})

describe('lossless formatting', () => {
  const precise = '{"id":9007199254740993,"safe":9007199254740991,"quoted":"9007199254740993","huge":1e400,"tiny":1e-400,"decimal":0.1234567890123456789,"negativeZero":-0,"exp":1.00E+001,"repeat":1,"repeat":2}'
  it('keeps every scalar spelling and repeated member in both actions', () => {
    expect(minifyJson(precise)).toEqual({ output: precise, error: null })
    const formatted = formatJson(precise)
    expect(formatted.error).toBeNull()
    expect(formatted.output).toContain('  "id": 9007199254740993')
    expect(minifyJson(formatted.output)).toEqual({ output: precise, error: null })
  })
  it('preserves special and escaped names, sorts only the root, and keeps stable duplicates', () => {
    const source = '{"z":{"z":1,"a":2},"__proto__":{"sentinel":true},"a":1,"\\u0061":2}'
    const result = minifyJson(source, { sortKeys: true })
    expect(result.error).toBeNull()
    expect(result.output).toBe('{"__proto__":{"sentinel":true},"a":1,"\\u0061":2,"z":{"z":1,"a":2}}')
    const sorted = sortTopLevelKeys(JSON.parse('{"__proto__":1,"a":2}'))
    expect(Object.hasOwn(sorted as object, '__proto__')).toBe(true)
  })
  it('repairs syntax, not punctuation inside strings', () => {
    const input = String.raw`{note:"literal ,} {x: and ,]", nested:[{name:"\"quote\",]",},], escaped:"\\u0041",}`
    const expected = String.raw`{"note":"literal ,} {x: and ,]","nested":[{"name":"\"quote\",]"}],"escaped":"\\u0041"}`
    expect(minifyJson(input)).toEqual({ output: expected, error: null })
  })
  it.each(['01','-01','1.','1e','1e+', '+1','truefalse','null 1','{"x":1}x','{"x": [,]}','{,}','{"x":1,,}','[1,,]','[1 2]','{x:undefined}','{x:"\\x41"}','{x:"a\nb"}','{x:"\\u00zz"}','{"x":.1}'])('rejects malformed syntax %s', input => {
    expect(formatJson(input).output).toBe('')
    expect(formatJson(input).error).toContain('does not look like valid JSON')
  })
  it('bounds input, depth, and inflated pretty output without partial data', () => {
    expect(formatJson('"' + 'a'.repeat(1024 * 1024) + '"')).toEqual({output:'',error:'JSON input is too large. Use at most 1,048,576 characters.'})
    expect(formatJson('['.repeat(257) + '0' + ']'.repeat(257)).error).toContain('nested too deeply')
    const source = '['.repeat(128) + Array(40000).fill('0').join(',') + ']'.repeat(128)
    expect(formatJson(source).error).toContain('too large')
    expect(minifyJson(source)).toEqual({output:source,error:null})
  })
})
