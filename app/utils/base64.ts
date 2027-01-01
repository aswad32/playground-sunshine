export interface Base64Result {
  output: string
  error: string | null
}

export type Base64Alphabet = 'standard' | 'url'

export function encodeBase64(input: string, alphabet: Base64Alphabet = 'standard'): Base64Result {
  if (!input) return { output: '', error: null }

  try {
    const bytes = new TextEncoder().encode(input)
    const binary = Array.from(bytes)
      .map((b) => String.fromCharCode(b))
      .join('')
    const standard = btoa(binary)
    return {
      output: alphabet === 'url' ? standard.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : standard,
      error: null,
    }
  } catch {
    return { output: '', error: 'Failed to encode input.' }
  }
}

export function decodeBase64(input: string, alphabet: Base64Alphabet = 'standard'): Base64Result {
  // Preserve the previous decoder's surrounding trim and atob ASCII whitespace.
  const clean = input.trim().replace(/[\t\n\f\r ]/g, '')
  if (!clean) return { output: '', error: null }

  const invalid = {
    output: '',
    error: "This doesn't look like valid Base64. Check the selected alphabet, characters, padding, and unused bits.",
  }
  const pattern = alphabet === 'url' ? /^[A-Za-z0-9_-]+={0,2}$/ : /^[A-Za-z0-9+/]+={0,2}$/
  if (!pattern.test(clean)) return invalid

  const standard = alphabet === 'url' ? clean.replace(/-/g, '+').replace(/_/g, '/') : clean
  const unpadded = standard.replace(/=+$/, '')
  if (unpadded.length % 4 === 1) return invalid

  let binary: string
  try {
    binary = atob(standard)
    const canonical = btoa(binary)
    // Accept omitted padding, but require exact canonical bits and padding when present.
    if (standard !== canonical && standard !== canonical.replace(/=+$/, '')) return invalid
  } catch {
    return invalid
  }

  try {
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    // ignoreBOM preserves a leading U+FEFF as part of the decoded text.
    return { output: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes), error: null }
  } catch {
    return { output: '', error: 'Valid Base64, but the decoded bytes are not valid UTF-8 text.' }
  }
}
