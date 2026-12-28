import md5 from 'js-md5'

export type HashAlgorithm = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512'


export const MAX_HASH_FILE_BYTES = 64 * 1024 * 1024

const HEX_LENGTH: Record<HashAlgorithm, number> = {
  MD5: 32, 'SHA-1': 40, 'SHA-256': 64, 'SHA-512': 128,
}

export function compareChecksum(expected: string, hash: string, algorithm: HashAlgorithm) {
  const normalized = expected.trim().toLowerCase()
  if (!normalized) return 'blank'
  if (normalized.length !== HEX_LENGTH[algorithm] || !/^[0-9a-f]+$/.test(normalized)) return 'invalid'
  if (!hash) return 'pending'
  return normalized === hash.toLowerCase() ? 'match' : 'mismatch'
}

export function checksumLength(algorithm: HashAlgorithm): number {
  return HEX_LENGTH[algorithm]
}

export interface HashResult {
  hash: string
  error: string | null
}

async function subtleHash(algorithm: 'SHA-1' | 'SHA-256' | 'SHA-512', data: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest(algorithm, data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function hashText(input: string, algorithm: HashAlgorithm): Promise<HashResult> {
  if (!input) return { hash: '', error: null }

  try {
    const encoded = new TextEncoder().encode(input)

    if (algorithm === 'MD5') {
      return { hash: md5(encoded), error: null }
    }

    const hash = await subtleHash(algorithm, encoded.buffer as ArrayBuffer)
    return { hash, error: null }
  } catch {
    return { hash: '', error: 'Failed to compute hash.' }
  }
}

export async function hashFile(file: File, algorithm: HashAlgorithm): Promise<HashResult> {
  if (file.size > MAX_HASH_FILE_BYTES) return { hash: '', error: 'Choose a file of 64 MiB or less.' }
  try {
    const buffer = await file.arrayBuffer()

    if (algorithm === 'MD5') {
      return { hash: md5(buffer), error: null }
    }

    const hash = await subtleHash(algorithm, buffer)
    return { hash, error: null }
  } catch {
    return { hash: '', error: 'Failed to hash file.' }
  }
}
