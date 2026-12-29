export interface JwtHeader {
  alg?: unknown
  typ?: unknown
  [key: string]: unknown
}

export interface JwtPayload {
  exp?: unknown
  iat?: unknown
  sub?: unknown
  [key: string]: unknown
}

export interface JwtDecodeResult {
  header: JwtHeader | null
  payload: JwtPayload | null
  signature: string
  error: string | null
  isExpired: boolean
  expiresAt: Date | null
  invalidExpiry: boolean
}

function decodeBase64Url(str: string): unknown {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(str.length + ((4 - (str.length % 4)) % 4), '=')
  const decoded = atob(padded)
  const bytes = Uint8Array.from(decoded, character => character.charCodeAt(0))
  return JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes))
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function decodeJwt(input: string): JwtDecodeResult {
  const empty: JwtDecodeResult = {
    header: null,
    payload: null,
    signature: '',
    error: null,
    isExpired: false,
    expiresAt: null,
    invalidExpiry: false,
  }

  const trimmed = input.trim()
  if (!trimmed) return empty

  const parts = trimmed.split('.')
  if (parts.length !== 3) {
    return {
      ...empty,
      error: "This doesn't look like a valid JWT. Make sure it has three dot-separated parts.",
    }
  }

  try {
    const header = decodeBase64Url(parts[0])
    const payload = decodeBase64Url(parts[1])
    if (!isJsonObject(header) || !isJsonObject(payload)) throw new Error('Expected JSON objects')
    const signature = parts[2]

    let isExpired = false
    let expiresAt: Date | null = null

    let invalidExpiry = false
    if (Object.prototype.hasOwnProperty.call(payload, 'exp')) {
      if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
        const milliseconds = payload.exp * 1000
        const date = new Date(milliseconds)
        if (Number.isFinite(date.getTime())) {
          expiresAt = date
          isExpired = Date.now() >= milliseconds
        } else invalidExpiry = true
      } else invalidExpiry = true
    }

    return { header, payload, signature, error: null, isExpired, expiresAt, invalidExpiry }
  } catch {
    return {
      ...empty,
      error: "This doesn't look like a valid JWT. Make sure it has three dot-separated parts.",
    }
  }
}
