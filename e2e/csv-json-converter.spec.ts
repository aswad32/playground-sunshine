import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { captureUnexpectedRequests } from './helpers/privacyRequests'

async function openConverter(page: Page) {
  await page.goto('/tools/csv-json-converter')
  const converter = page.locator('[aria-label="CSV JSON converter"]')
  await expect(converter).toHaveAttribute('aria-busy', 'false')
  return converter
}

test('manual conversion exports only the current input and direction, with correct bytes and format', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const converter = await openConverter(page)
  await page.waitForLoadState('networkidle')
  const marker = 'sunshine-csv-private-fixture-113'
  const requests = captureUnexpectedRequests(page, marker)
  const input = converter.locator('#input')
  const output = converter.locator('#conversion-output')
  const convert = converter.getByRole('button', { name: 'Convert', exact: true })
  const copy = converter.getByRole('button', { name: /^(Copy|Copied!)$/ })
  const download = converter.getByRole('button', { name: 'Download' })
  await page.evaluate(() => {
    const createObjectURL = URL.createObjectURL.bind(URL)
    const types: string[] = []
    Object.defineProperty(window, 'csvDownloadTypes', { value: types })
    URL.createObjectURL = (object: Blob | MediaSource) => {
      if (object instanceof Blob) types.push(object.type)
      return createObjectURL(object)
    }
  })
  async function checkDownload(name: string, bytes: string) {
    const pending = page.waitForEvent('download')
    await download.click()
    const file = await pending
    expect(file.suggestedFilename()).toBe(name)
    expect(await readFile((await file.path())!, 'utf8')).toBe(bytes)
  }

  await input.fill('sku,qty\n00042,1')
  await expect(output).toHaveValue('')
  await expect(copy).toHaveCount(0)
  await convert.click()
  const expected = JSON.stringify([{ sku: '00042', qty: '1' }], null, 2)
  await expect(output).toHaveValue(expected)
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected)
  await checkDownload('converted.json', expected)

  await input.fill('sku,qty\n' + marker + ',2')
  await expect(output).toHaveValue('')
  await expect(copy).toHaveCount(0)
  await expect(download).toHaveCount(0)
  await convert.click()
  await expect(output).toHaveValue(JSON.stringify([{ sku: marker, qty: '2' }], null, 2))
  await converter.getByRole('button', { name: 'JSON → CSV' }).click()
  await expect(input).toHaveValue('sku,qty\n' + marker + ',2')
  await expect(output).toHaveValue('')
  await expect(copy).toHaveCount(0)
  await expect(download).toHaveCount(0)
  await convert.click()
  await expect(converter.getByRole('alert')).toContainText('valid JSON')
  await expect(download).toHaveCount(0)

  await input.fill(JSON.stringify([{ sku: marker, qty: 2 }]))
  await expect(converter.getByRole('alert')).toHaveCount(0)
  await expect(output).toHaveValue('')
  await convert.click()
  const csv = 'sku,qty\r\n' + marker + ',2'
  // DOM textareas normalize CRLF to LF; the actual downloaded bytes must not.
  await expect(output).toHaveValue(csv.replace('\r\n', '\n'))
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(csv)
  await checkDownload('converted.csv', csv)
  expect(await page.evaluate(() => (window as unknown as { csvDownloadTypes: string[] }).csvDownloadTypes)).toEqual(['application/json', 'text/csv'])
  await converter.getByRole('button', { name: 'CSV → JSON' }).click()
  await expect(output).toHaveValue('')
  await expect(download).toHaveCount(0)
  await input.fill('sku,qty\n00042,1')
  await convert.click()
  await expect(output).toHaveValue(expected)
  await converter.getByRole('button', { name: 'Clear' }).click()
  await expect(input).toHaveValue('')
  await expect(output).toHaveValue('')
  await expect(convert).toBeDisabled()
  await expect(download).toHaveCount(0)
  expect(requests).toEqual([])
})

test('late and overlapping clipboard attempts cannot relabel current output', async ({ page }) => {
  const converter = await openConverter(page)
  const input = converter.locator('#input')
  const convert = converter.getByRole('button', { name: 'Convert', exact: true })
  const copy = converter.getByRole('button', { name: /^(Copy|Copied!)$/ })
  const alert = converter.getByRole('alert')
  await input.fill('sku,qty\none,1')
  await convert.click()
  await page.evaluate(() => {
    const attempts: { resolve: () => void, reject: (error: Error) => void }[] = []
    Object.defineProperty(window, 'settleCsvCopy', { value: (i: number, success: boolean) => {
      const attempt = attempts[i]!
      if (success) attempt.resolve()
      else attempt.reject(new Error('Synthetic failure'))
    } })
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: () => new Promise<void>((resolve, reject) => { attempts.push({ resolve, reject }) }),
    })
  })
  const settle = (i: number, success: boolean) => page.evaluate(({ i, success }) => (window as unknown as { settleCsvCopy: (i: number, success: boolean) => void }).settleCsvCopy(i, success), { i, success })
  await copy.click()
  await input.fill('sku,qty\ntwo,2')
  await convert.click()
  await settle(0, true)
  await expect(copy).toHaveText('Copy')
  await copy.click()
  await copy.click()
  await settle(2, false)
  await expect(alert).toContainText('Could not copy')
  await settle(1, true)
  await expect(alert).toContainText('Could not copy')
  await expect(copy).toHaveText('Copy')
  await copy.click()
  await settle(3, true)
  await expect(copy).toHaveText('Copied!')
  await expect(alert).toHaveCount(0)
  await copy.click()
  await converter.getByRole('button', { name: 'Clear' }).click()
  await settle(4, false)
  await expect(alert).toHaveCount(0)
  await expect(copy).toHaveCount(0)
})

test('composition invalidates before commit and current input remains usable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  const converter = await openConverter(page)
  const input = converter.locator('#input')
  const output = converter.locator('#conversion-output')
  const convert = converter.getByRole('button', { name: 'Convert', exact: true })
  await input.fill('sku,qty\none,1')
  await convert.click()
  await expect(converter.getByRole('button', { name: 'Download' })).toBeVisible()
  await input.dispatchEvent('compositionstart', { data: '' })
  await expect(output).toHaveValue('')
  await expect(convert).toBeDisabled()
  await expect(converter.getByRole('button', { name: 'Download' })).toHaveCount(0)
  await input.evaluate((element: HTMLTextAreaElement) => {
    element.value = 'sku,qty\n中文,1'
    element.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, data: '中文' }))
  })
  await expect(convert).toBeDisabled()
  await input.dispatchEvent('compositionend', { data: '中文' })
  await expect(convert).toBeEnabled()
  await convert.click()
  await expect(output).toHaveValue(JSON.stringify([{ sku: '中文', qty: '1' }], null, 2))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('pre-hydration converter controls are disabled', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('**/*', async route => {
    if (route.request().resourceType() === 'script') await held
    await route.continue()
  })
  const converter = page.locator('[aria-label="CSV JSON converter"]')
  try {
    await page.goto('/tools/csv-json-converter', { waitUntil: 'commit' })
    await expect(converter).toHaveAttribute('aria-busy', 'true')
    await expect(converter.locator('#input')).toBeDisabled()
    await expect(converter.getByRole('button', { name: 'JSON → CSV' })).toBeDisabled()
  } finally {
    release()
  }
  await expect(converter).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  await expect(converter.locator('#input')).toBeEnabled()
})


test.describe('CSV ↔ JSON Converter', () => {
  test('includes later columns and rejects invalid JSON rows without stale output', async ({ page }) => {
    await openConverter(page)
    await page.getByRole('button', { name: 'JSON → CSV' }).click()
    const input = page.getByLabel('JSON Input')
    await input.fill('[{"name":"Alice"},{"name":"Bob","city":"Paris"}]')
    await page.getByRole('button', { name: 'Convert' }).click()
    await expect(page.locator('textarea[readonly]')).toHaveValue('name,city\nAlice,\nBob,Paris')

    await input.fill('[{"name":"Alice"},null]')
    await page.getByRole('button', { name: 'Convert' }).click()
    await expect(page.getByRole('alert')).toContainText('must be an object')
    await expect(page.getByRole('button', { name: 'Download' })).toHaveCount(0)
  })
})

test('fatal CSV diagnostics block all exports and recover with corrected records', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const converter = await openConverter(page)
  // At phone width clicking Convert scrolls the footer links into view, which
  // triggers Nuxt's normal visible-link prefetch. Finish that navigation-only
  // activity before entering any private fixture; keep the request guard strict.
  await page.locator('footer').scrollIntoViewIfNeeded()
  await page.waitForLoadState('networkidle')
  await converter.locator('#input').scrollIntoViewIfNeeded()
  await page.waitForLoadState('networkidle')
  const marker = 'sunshine-csv-private-fixture-116'
  const requests = captureUnexpectedRequests(page, marker)
  const input = converter.locator('#input')
  const output = converter.locator('#conversion-output')
  const convert = converter.getByRole('button', { name: 'Convert', exact: true })
  const copy = converter.getByRole('button', { name: /^(Copy|Copied!)$/ })
  const download = converter.getByRole('button', { name: 'Download' })
  const alert = converter.getByRole('alert')
  await input.fill('sku,title\n0007,Album\n0008,Other')
  await convert.click()
  await expect(output).toHaveValue(JSON.stringify([{ sku: '0007', title: 'Album' }, { sku: '0008', title: 'Other' }], null, 2))
  await input.fill('sku,title\n0007,Album,' + marker + '\n0008,Other')
  await expect(copy).toHaveCount(0)
  await convert.click()
  await expect(alert).toContainText('more fields than the header in data record 1')
  await expect(alert).not.toContainText(marker)
  await expect(output).toHaveCount(0)
  await expect(download).toHaveCount(0)
  await expect(copy).toHaveCount(0)
  await input.fill('sku,title\n0007,"Album\n0008,' + marker)
  await expect(alert).toHaveCount(0)
  await convert.click()
  await expect(alert).toContainText('malformed quoted fields')
  await expect(alert).not.toContainText(marker)
  await expect(download).toHaveCount(0)
  await expect(copy).toHaveCount(0)
  await input.fill('sku,title\n0007,"Album, ""Live""\nEncore"\n0008')
  await expect(alert).toHaveCount(0)
  await convert.click()
  const expected = JSON.stringify([{ sku: '0007', title: 'Album, "Live"\nEncore' }, { sku: '0008', title: '' }], null, 2)
  await expect(output).toHaveValue(expected)
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected)
  const pending = page.waitForEvent('download')
  await download.click()
  const file = await pending
  expect(file.suggestedFilename()).toBe('converted.json')
  expect(await readFile((await file.path())!, 'utf8')).toBe(expected)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await input.fill('sku\n0007\n0008')
  await convert.click()
  await expect(output).toHaveValue(JSON.stringify([{ sku: '0007' }, { sku: '0008' }], null, 2))
  expect(requests).toEqual([])
})
