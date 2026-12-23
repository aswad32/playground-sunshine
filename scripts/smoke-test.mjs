#!/usr/bin/env node
import { readdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export async function discoverRoutes() {
  const pages = await readdir(new URL('../app/pages/tools/', import.meta.url))
  return ['/', '/privacy', '/terms', ...pages.filter(name => name.endsWith('.vue')).sort().map(name => `/tools/${name.slice(0, -4)}`)]
}

export async function smokeRoutes(base, routes, fetchPage = fetch) {
  const titles = new Set()
  let failures = 0
  for (const route of routes) {
    try {
      const response = await fetchPage(new URL(route, base), {
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      if (!response.headers.get('content-type')?.includes('text/html')) throw new Error('Expected HTML')
      const title = (await response.text()).match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]
      if (!title?.includes('Playground Sunshine') || titles.has(title)) throw new Error('Missing or duplicate page title')
      titles.add(title)
      console.log(`OK ${route}`)
    } catch (error) {
      failures++
      console.error(`FAIL ${route}: ${error.message}`)
    }
  }
  if (failures) throw new Error(`Smoke failed: ${failures}/${routes.length} routes. Check deployment protection for 401/403; do not disable protection just to pass.`)
  console.log(`Smoke passed: ${routes.length} routes.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.BASE_URL) throw new Error('BASE_URL required')
  await smokeRoutes(process.env.BASE_URL, await discoverRoutes())
}
