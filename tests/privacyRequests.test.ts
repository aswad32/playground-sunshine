import { describe, expect, it } from 'vitest'
import { isNuxtDevMetadataPoll } from '../e2e/helpers/privacyRequests'

const origin = 'http://localhost:3000'
const endpoint = origin + '/_nuxt/builds/meta/dev.json'
const marker = 'sunshine-private-fixture-103'
const details = (url = endpoint, method = 'GET', body: string | null = null, headers: Record<string, string> = {}) => ({
  url: () => url, method: () => method, postData: () => body, headers: () => headers,
})

describe('development metadata poll exception', () => {
  it('allows only the fixed same-origin bodyless development GET', () => {
    expect(isNuxtDevMetadataPoll(details(), origin, false, marker)).toBe(true)
  })
  it('never allows the same request during static verification', () => {
    expect(isNuxtDevMetadataPoll(details(), origin, true, marker)).toBe(false)
  })
  it('does not allow another origin or path', () => {
    expect(isNuxtDevMetadataPoll(details('https://example.test/_nuxt/builds/meta/dev.json'), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(origin + '/api/collect'), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(), 'http://127.0.0.1:3100', false, marker)).toBe(false)
  })
  it('does not allow a query or body, or non-GET methods', () => {
    expect(isNuxtDevMetadataPoll(details(endpoint + '?x=' + marker), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(endpoint + '?'), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(endpoint, 'GET', marker), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(endpoint, 'POST'), origin, false, marker)).toBe(false)
  })
  it('does not allow the synthetic input marker in request headers', () => {
    expect(isNuxtDevMetadataPoll(details(endpoint, 'GET', null, { 'x-private': marker }), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(endpoint, 'GET', null, { [marker]: 'value' }), origin, false, marker)).toBe(false)
    expect(isNuxtDevMetadataPoll(details(endpoint, 'GET', null, { referer: origin + '/?x=' + marker }), origin, false, marker)).toBe(false)
  })
})
