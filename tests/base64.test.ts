import { describe, it, expect } from 'vitest'
import { encodeBase64, decodeBase64 } from '~/utils/base64'

describe('encodeBase64', () => {
  it('encodes plain ASCII text correctly', () => {
    const { output, error } = encodeBase64('Hello, World!')
    expect(error).toBeNull()
    expect(output).toBe('SGVsbG8sIFdvcmxkIQ==')
  })

  it('encodes Unicode text correctly', () => {
    const { output, error } = encodeBase64('café')
    expect(error).toBeNull()
    expect(output).toBeTruthy()
    // round-trip: decoding the encoded value should give back the original
    const decoded = decodeBase64(output)
    expect(decoded.output).toBe('café')
  })

  it('returns empty output for empty input', () => {
    const { output, error } = encodeBase64('')
    expect(output).toBe('')
    expect(error).toBeNull()
  })

  it('handles emoji correctly via round-trip', () => {
    const { output, error } = encodeBase64('🚀')
    expect(error).toBeNull()
    const decoded = decodeBase64(output)
    expect(decoded.output).toBe('🚀')
  })
})

describe('decodeBase64', () => {
  it('decodes valid Base64 to correct plain text', () => {
    const { output, error } = decodeBase64('SGVsbG8sIFdvcmxkIQ==')
    expect(error).toBeNull()
    expect(output).toBe('Hello, World!')
  })

  it('decodes padded Base64 with whitespace trimmed', () => {
    const { output, error } = decodeBase64('  SGVsbG8=  ')
    expect(error).toBeNull()
    expect(output).toBe('Hello')
  })

  it('returns empty output for empty input', () => {
    const { output, error } = decodeBase64('')
    expect(output).toBe('')
    expect(error).toBeNull()
  })

  it('returns an error for invalid Base64', () => {
    const { output, error } = decodeBase64('not!!!valid%%%base64')
    expect(output).toBe('')
    expect(error).toBeTruthy()
    expect(error).toContain("valid Base64")
  })

  it('encodes and decodes roundtrip for multi-line text', () => {
    const original = 'line one\nline two\nline three'
    const { output: encoded } = encodeBase64(original)
    const { output: decoded } = decodeBase64(encoded)
    expect(decoded).toBe(original)
  })
})

describe('strict alphabets and UTF-8', () => {
  it('encodes standard and unpadded Base64URL explicitly', () => {
    expect(encodeBase64('😀').output).toBe('8J+YgA==')
    expect(encodeBase64('😀', 'url').output).toBe('8J-YgA')
    expect(encodeBase64('࠿', 'url').output).toBe('4KC_')
  })
  it('accepts exact padded and unpadded representations in selected alphabet', () => {
    expect(decodeBase64(' Z g ==\t\n').output).toBe('f')
    expect(decodeBase64('Zg').output).toBe('f')
    expect(decodeBase64('8J-YgA==', 'url').output).toBe('😀')
    expect(decodeBase64('8J-YgA', 'url').output).toBe('😀')
    expect(decodeBase64('4KC_', 'url').output).toBe('࠿')
    expect(decodeBase64(' \r\n ', 'url')).toEqual({ output: '', error: null })
  })
  it.each(['Z', 'Zg=', 'Zg===', 'Z=g=', 'Zh==', 'Zh', 'Zm9=', 'Zm9', '8J-YgA==', 'a\u00a0b', '%%%'])('rejects invalid standard input: %s', (input) => {
    expect(decodeBase64(input)).toMatchObject({ output: '', error: expect.stringContaining('valid Base64') })
  })
  it.each(['8J+YgA==', '4KC/', '8J-YgA=', 'Zh==', 'Zh'])('rejects invalid URL input: %s', (input) => {
    expect(decodeBase64(input, 'url')).toMatchObject({ output: '', error: expect.stringContaining('valid Base64') })
  })
  it.each(['/w==', 'wK8=', '4oI=', '7aCA'])('distinguishes valid canonical bytes that are not UTF-8: %s', (input) => {
    expect(decodeBase64(input)).toEqual({ output: '', error: 'Valid Base64, but the decoded bytes are not valid UTF-8 text.' })
  })
  it.each(['\uFEFFtext', '\uFEFF', '中文 café 😀 \uFFFD'])('preserves exact UTF-8 text %s', (value) => {
    for (const alphabet of ['standard', 'url'] as const) {
      const encoded = encodeBase64(value, alphabet)
      expect(encoded.error).toBeNull()
      expect(decodeBase64(encoded.output, alphabet)).toEqual({ output: value, error: null })
    }
  })
})
