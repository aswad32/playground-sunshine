import { test, expect } from '@playwright/test'
import { captureUnexpectedRequests } from './helpers/privacyRequests'

const segment = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
const token = (header: unknown, payload: unknown) => `${segment(header)}.${segment(payload)}.synthetic`

test('decodes UTF-8 and copies current unverified claims locally', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/tools/jwt-decoder')
  const main = page.getByRole('main')
  const input = main.getByLabel('JWT Token')
  await expect(main).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  await expect(input).toBeEnabled()
  await page.waitForLoadState('networkidle')
  const marker = 'sunshine-jwt-private-fixture-105'
  const requests = captureUnexpectedRequests(page, marker)
  const claims = main.locator('#jwt-decoded-claims')
  const decodeError = main.locator('#jwt-decode-error')
  const payload = { name: 'Nur Aisyah 中文 ☀️', city: 'Kuala Lumpur' }
  await input.fill(token({ alg: 'none', label: '中文' }, payload))
  await expect(claims.locator('pre').nth(0)).toHaveText(JSON.stringify({ alg: 'none', label: '中文' }, null, 2))
  await expect(claims.locator('pre').nth(1)).toHaveText(JSON.stringify(payload, null, 2))
  await expect(page.getByText('No expiry information in the decoded payload.')).toBeVisible()
  await expect(page.getByText(/Decoded claims are unverified/)).toBeVisible()
  await page.getByRole('button', { name: 'Copy decoded payload' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(JSON.stringify(payload, null, 2))
  const malformed = Buffer.concat([Buffer.from('{"name":"private-marker-'), Buffer.from([0xc3, 0x28]), Buffer.from('"}')]).toString('base64url')
  await input.fill(`${segment({ alg: 'none' })}.${malformed}.synthetic`)
  await expect(decodeError).toHaveText("This doesn't look like a valid JWT. Make sure it has three dot-separated parts.")
  await expect(claims).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Copy decoded payload' })).toHaveCount(0)
  await main.getByRole('button', { name: 'Clear' }).click()
  await expect(input).toHaveValue('')
  await expect(decodeError).toHaveCount(0)
  const nonObject = token({}, ['not-an-object'])
  await input.fill(nonObject)
  await expect(input).toHaveValue(nonObject)
  await expect(decodeError).toContainText("doesn't look like a valid JWT")
  await expect(claims).toHaveCount(0)
  await expect(main.getByRole('button', { name: 'Copy decoded payload' })).toHaveCount(0)
  await input.fill(token({}, { exp: 1e100 }))
  await expect(main.getByRole('alert')).toContainText('Invalid expiry claim')
  await expect(page.getByText('Invalid Date')).toHaveCount(0)
  await input.fill(token({}, { exp: 1, name: 'ASCII' }))
  await expect(main.getByRole('alert')).toContainText('The unverified expiry claim indicates expiration on')
  await expect(claims.locator('pre').nth(1)).toContainText('ASCII')
  // Include a unique marker literally in the synthetic token's unverified signature.
  await input.fill(`${segment({ alg: 'none' })}.${segment({ name: marker })}.${marker}`)
  await expect(claims.locator('pre').nth(1)).toContainText(marker)
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(claims).toHaveCount(0)
  expect(requests).toEqual([])
})

// Hold actual app scripts on a fresh page: SSR controls must not accept input
// until the client handlers have mounted. Release immediately after verifying.
test('pre-hydration controls cannot accept a token or clear it', async ({ page }) => {
  let releaseScripts!: () => void
  const held = new Promise<void>(resolve => { releaseScripts = resolve })
  await page.route('**/*', async route => {
    if (route.request().resourceType() === 'script') await held
    await route.continue()
  })
  try {
    await page.goto('/tools/jwt-decoder', { waitUntil: 'commit' })
    const main = page.getByRole('main')
    await expect(main).toHaveAttribute('aria-busy', 'true')
    await expect(main.getByLabel('JWT Token')).toBeDisabled()
    await expect(main.getByRole('button', { name: 'Clear' })).toBeDisabled()
  } finally {
    releaseScripts()
  }
  const main = page.getByRole('main')
  await expect(main).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  const input = main.getByLabel('JWT Token')
  await expect(input).toBeEnabled()
  await input.fill(token({}, { name: 'ready' }))
  await expect(main.locator('#jwt-decoded-claims pre').nth(1)).toContainText('ready')
})
