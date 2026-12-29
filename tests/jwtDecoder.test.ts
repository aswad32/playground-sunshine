import { describe, it, expect, vi } from 'vitest'
import { decodeJwt } from '../app/utils/jwtDecoder'

// A JWT with payload: { sub: "1234567890", name: "John Doe", iat: 1516239022 }
const VALID_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

// A JWT with exp in the past (exp: 1)
const EXPIRED_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0IiwiZXhwIjoxfQ.signature'

// A JWT with exp far in the future (exp: 9999999999)
const FUTURE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0IiwiZXhwIjo5OTk5OTk5OTk5fQ.signature'

describe('decodeJwt', () => {
  it('returns empty result for empty input', () => {
    const result = decodeJwt('')
    expect(result.header).toBeNull()
    expect(result.payload).toBeNull()
    expect(result.error).toBeNull()
  })

  it('returns empty result for whitespace-only input', () => {
    const result = decodeJwt('   ')
    expect(result.header).toBeNull()
    expect(result.error).toBeNull()
  })

  it('decodes a valid JWT header correctly', () => {
    const result = decodeJwt(VALID_JWT)
    expect(result.error).toBeNull()
    expect(result.header).toMatchObject({ alg: 'HS256', typ: 'JWT' })
  })

  it('decodes a valid JWT payload correctly', () => {
    const result = decodeJwt(VALID_JWT)
    expect(result.error).toBeNull()
    expect(result.payload).toMatchObject({ sub: '1234567890', name: 'John Doe' })
  })

  it('exposes the signature segment', () => {
    const result = decodeJwt(VALID_JWT)
    expect(result.signature).toBe('SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c')
  })

  it('marks an expired token as expired', () => {
    const result = decodeJwt(EXPIRED_JWT)
    expect(result.isExpired).toBe(true)
    expect(result.expiresAt).not.toBeNull()
  })

  it('does not mark a future token as expired', () => {
    const result = decodeJwt(FUTURE_JWT)
    expect(result.isExpired).toBe(false)
    expect(result.expiresAt).not.toBeNull()
  })

  it('returns no expiry info when exp is absent', () => {
    const result = decodeJwt(VALID_JWT)
    expect(result.isExpired).toBe(false)
    expect(result.expiresAt).toBeNull()
  })

  it('returns error for a string with wrong number of parts', () => {
    const result = decodeJwt('only.two')
    expect(result.error).toContain("doesn't look like a valid JWT")
    expect(result.header).toBeNull()
  })

  it('returns error for non-base64 segments', () => {
    const result = decodeJwt('not.valid.base64!!!')
    expect(result.error).toContain("doesn't look like a valid JWT")
  })
})

const segment = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
const token = (header: unknown, payload: unknown) => `${segment(header)}.${segment(payload)}.synthetic`

describe('UTF-8 and unverified claim handling', () => {
  it('preserves Unicode in header and payload, including literal replacement characters', () => {
    const header = { alg: 'none', label: '中文' }
    const payload = { name: 'Nur Aisyah 中文 ☀️', marker: '\uFFFD' }
    expect(decodeJwt(token(header, payload))).toMatchObject({ header, payload, error: null, invalidExpiry: false })
  })

  it('rejects malformed UTF-8 with a fixed message', () => {
    const invalid = Buffer.concat([Buffer.from('{"name":"secret-fixture-'), Buffer.from([0xc3, 0x28]), Buffer.from('"}')]).toString('base64url')
    for (const t of [`${segment({})}.${invalid}.synthetic`, `${invalid}.${segment({})}.synthetic`]) {
      const result = decodeJwt(t)
      expect(result).toMatchObject({ header: null, payload: null, signature: '' })
      expect(result.error).toBe("This doesn't look like a valid JWT. Make sure it has three dot-separated parts.")
    }
  })

  it.each([null, [], 5, 'scalar', true])('rejects non-object header or payload: %j', invalid => {
    for (const t of [token(invalid, {}), token({}, invalid)]) {
      expect(decodeJwt(t)).toMatchObject({ header: null, payload: null, signature: '', error: expect.any(String) })
    }
  })

  it.each([null, '1', {}, [], 1e100])('marks unusable exp claim: %j', exp => {
    expect(decodeJwt(token({}, { exp }))).toMatchObject({ error: null, expiresAt: null, isExpired: false, invalidExpiry: true })
  })

  it('marks an overflowing parsed number without displaying an invalid date', () => {
    const invalid = Buffer.from('{"exp":1e309}').toString('base64url')
    expect(decodeJwt(`${segment({})}.${invalid}.synthetic`)).toMatchObject({ error: null, expiresAt: null, isExpired: false, invalidExpiry: true })
  })

  it('treats an expiry equal to the current time as expired, unlike a later one', () => {
    const expired = 1700000000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(expired * 1000)
    try {
      expect(decodeJwt(token({}, { exp: expired })).isExpired).toBe(true)
      expect(decodeJwt(token({}, { exp: expired + 0.5 })).isExpired).toBe(false)
    } finally {
      clock.mockRestore()
    }
  })
})
