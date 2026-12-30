import { expect, test } from '@playwright/test'
import { captureUnexpectedRequests } from './helpers/privacyRequests'

const fixture = 'https://example.test/shop?edition=silver&edition=black&format=&flag&q=Kuala+Lumpur&symbol=%2B&caption=%26%3D#info?skip=x'

test('inspects ordered query pairs, copies current JSON only and never requests the URL', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/tools/url-query-inspector')
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  await page.waitForLoadState('networkidle')
  const marker = 'sunshine-query-private-fixture-103'
  const requests = captureUnexpectedRequests(page, marker)
  const input = page.getByLabel('HTTP(S) URL')
  const region = page.getByRole('region', { name: 'Query parameters' })
  const rows = region.locator('tbody tr')
  const copy = page.getByRole('button', { name: 'Copy JSON' })
  await input.fill(fixture)
  await expect(rows).toHaveCount(7)
  expect(await rows.locator('td').allTextContents()).toEqual(['1', 'edition', 'silver', '2', 'edition', 'black', '3', 'format', '(empty)', '4', 'flag', '(empty)', '5', 'q', 'Kuala Lumpur', '6', 'symbol', '+', '7', 'caption', '&='])
  await expect(region.getByRole('link')).toHaveCount(0)
  await copy.click()
  await expect(region.getByRole('status')).toHaveText('Parameters copied.')
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toEqual([
    { name: 'edition', value: 'silver' }, { name: 'edition', value: 'black' }, { name: 'format', value: '' },
    { name: 'flag', value: '' }, { name: 'q', value: 'Kuala Lumpur' }, { name: 'symbol', value: '+' }, { name: 'caption', value: '&=' },
  ])
  await input.fill('https://user:password@example.test/private?%E5%AD%97=%F0%9F%98%80#hidden')
  await copy.click()
  await expect(region.getByRole('status')).toHaveText('Parameters copied.')
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toEqual([{ name: '字', value: '😀' }])
  for (const malformed of ['%ZZ', '%FF']) {
    await input.fill('https://example.test/?ok=1&x=' + malformed)
    await expect(region.getByRole('alert')).toContainText('malformed')
    await expect(rows).toHaveCount(0)
    await expect(copy).toBeDisabled()
  }
  await input.fill('https://example.test/?private=' + marker)
  await expect(rows.locator('td').last()).toHaveText(marker)
  await input.fill('https://example.test/#fragment?x=y')
  await expect(region).toContainText('no query parameters')
  await expect(copy).toBeDisabled()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(input).toHaveValue('')
  await expect(copy).toBeDisabled()
  expect(requests).toEqual([])
})

test('mobile route and limits leave no stale output', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  await page.getByRole('link', { name: /URL Query Parameter Inspector/ }).click()
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  const input = page.getByLabel('HTTP(S) URL')
  const copy = page.getByRole('button', { name: 'Copy JSON' })
  await input.fill('https://example.test/?a=' + 'x'.repeat(400))
  await expect(copy).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await input.fill('x'.repeat(100_001))
  await expect(page.getByRole('region', { name: 'Query parameters' }).getByRole('alert')).toContainText('limit')
  await expect(copy).toBeDisabled()
  await expect(page.getByRole('table')).toHaveCount(0)
})
