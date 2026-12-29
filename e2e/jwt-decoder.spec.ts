import { test, expect } from '@playwright/test'

const segment = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
const token = (header: unknown, payload: unknown) => `${segment(header)}.${segment(payload)}.synthetic`

test('decodes UTF-8 and copies current unverified claims locally', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/tools/jwt-decoder')
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  const input = page.getByLabel('JWT Token')
  const payload = { name: 'Nur Aisyah 中文 ☀️', city: 'Kuala Lumpur' }
  await input.fill(token({ alg: 'none', label: '中文' }, payload))
  await expect(page.locator('pre').nth(0)).toHaveText(JSON.stringify({ alg: 'none', label: '中文' }, null, 2))
  await expect(page.locator('pre').nth(1)).toHaveText(JSON.stringify(payload, null, 2))
  await expect(page.getByText('No expiry information in the decoded payload.')).toBeVisible()
  await expect(page.getByText(/Decoded claims are unverified/)).toBeVisible()
  await page.getByRole('button', { name: 'Copy decoded payload' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(JSON.stringify(payload, null, 2))
  const malformed = Buffer.concat([Buffer.from('{"name":"private-marker-'), Buffer.from([0xc3, 0x28]), Buffer.from('"}')]).toString('base64url')
  await input.fill(`${segment({ alg: 'none' })}.${malformed}.synthetic`)
  await expect(page.getByRole('alert')).toHaveText("This doesn't look like a valid JWT. Make sure it has three dot-separated parts.")
  await expect(page.locator('pre')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Copy decoded payload' })).toHaveCount(0)
  await input.fill(token({}, ['not-an-object']))
  await expect(page.getByRole('alert')).toContainText("doesn't look like a valid JWT")
  await input.fill(token({}, { exp: 1e100 }))
  await expect(page.getByRole('alert')).toContainText('Invalid expiry claim')
  await expect(page.getByText('Invalid Date')).toHaveCount(0)
  await input.fill(token({}, { exp: 1, name: 'ASCII' }))
  await expect(page.getByRole('alert')).toContainText('The unverified expiry claim indicates expiration on')
  await expect(page.locator('pre').nth(1)).toContainText('ASCII')
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.locator('pre')).toHaveCount(0)
  expect(requests).toEqual([])
})
