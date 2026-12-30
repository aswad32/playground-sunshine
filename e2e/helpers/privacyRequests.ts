import type { Page, Request } from '@playwright/test'

type RequestDetails = Pick<Request, 'url' | 'method' | 'postData' | 'headers'>

// Nuxt 4.4.4 payload.client.js schedules getAppManifest 1s after onNuxtReady.
// manifest.js fetches builds/meta/{buildId}.json without input or body.
// Only the exact development build metadata GET is unrelated to typing.
// Keep the production/static path strict and never allow query strings or bodies.
export function isNuxtDevMetadataPoll(request: RequestDetails, origin: string, staticBuild: boolean, marker: string): boolean {
  const devOrigin = 'http://localhost:3000'
  if (staticBuild || origin !== devOrigin) return false
  return request.url() === devOrigin + '/_nuxt/builds/meta/dev.json'
    && request.method() === 'GET'
    && request.postData() === null
    && !Object.entries(request.headers()).some(([name, value]) => name.includes(marker) || value.includes(marker))
}

// Record every other request, including same-origin traffic. Fixture markers
// in the otherwise-allowed request's headers also count as unexpected traffic.
export function captureUnexpectedRequests(page: Page, marker: string): string[] {
  const requests: string[] = []
  const origin = new URL(page.url()).origin
  const staticBuild = process.env.PLAYWRIGHT_STATIC === '1'
  page.on('request', request => {
    if (!isNuxtDevMetadataPoll(request, origin, staticBuild, marker)) {
      requests.push(request.method() + ' ' + request.url())
    }
  })
  return requests
}
