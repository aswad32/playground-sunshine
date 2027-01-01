import { expect, test } from '@playwright/test'
import { captureUnexpectedRequests } from './helpers/privacyRequests'

test('formatter preserves numeric lexemes and special keys in output, clipboard and downloads', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/tools/json-formatter')
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  await page.waitForLoadState('networkidle')
  const marker = 'sunshine-json-formatter-private-112'
  const requests = captureUnexpectedRequests(page, marker)
  const input = page.locator('#json-input')
  const output = page.locator('#json-output')
  const format = page.getByRole('button', { name: 'Format', exact: true })
  const minify = page.getByRole('button', { name: 'Minify', exact: true })
  const copy = page.getByRole('button', { name: 'Copy', exact: true })
  const download = page.getByRole('button', { name: 'Download', exact: true })
  const source = '{"z":9007199254740993,"n":1e400,"q":"9007199254740993","__proto__":{"sentinel":true},"note":"' + marker + '"}'
  await input.fill(source)
  await format.click()
  await expect(output).toHaveValue('{\n  "z": 9007199254740993,\n  "n": 1e400,\n  "q": "9007199254740993",\n  "__proto__": {\n    "sentinel": true\n  },\n  "note": "' + marker + '"\n}')
  await minify.click()
  await expect(output).toHaveValue(source)
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(source)
  await page.getByLabel('Sort Keys').check()
  await expect(copy).toBeDisabled()
  await expect(download).toBeDisabled()
  await minify.click()
  const sorted = '{"__proto__":{"sentinel":true},"n":1e400,"note":"' + marker + '","q":"9007199254740993","z":9007199254740993}'
  await expect(output).toHaveValue(sorted)
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(sorted)
  const downloadEvent = page.waitForEvent('download')
  await download.click()
  const file = await downloadEvent
  expect(file.suggestedFilename()).toBe('output.json')
  const stream = await file.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  expect(Buffer.concat(chunks).toString()).toBe(sorted)
  await input.fill('{note:"literal ,} {x: and ,]",}')
  await expect(output).toHaveValue('')
  await minify.click()
  await expect(output).toHaveValue('{"note":"literal ,} {x: and ,]"}')
  await input.evaluate(el => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    ;(el as HTMLTextAreaElement).value = '{"edit":1}'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
  })
  await expect(copy).toBeDisabled()
  await expect(format).toBeDisabled()
  await input.dispatchEvent('compositionend')
  await format.click()
  await expect(output).toHaveValue('{\n  "edit": 1\n}')
  await input.fill('{"id":01}')
  await minify.click()
  await expect(page.getByRole('alert')).toContainText('valid JSON')
  await expect(output).toHaveValue('')
  await expect(copy).toBeDisabled()
  expect(requests).toEqual([])
})

test('local file formatting and mobile layout preserve exact values', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/tools/json-formatter')
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  await page.locator('input[type=file]').setInputFiles({
    name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from('{"id":9007199254740993}'),
  })
  await expect(page.locator('#json-output')).toHaveValue('{\n  "id": 9007199254740993\n}')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.locator('#json-input')).toHaveValue('')
  await expect(page.locator('#json-output')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Copy', exact: true })).toBeDisabled()
})

test('obsolete file reads and clipboard feedback cannot replace current output', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    const read = FileReader.prototype.readAsArrayBuffer
    FileReader.prototype.readAsArrayBuffer = function (blob) {
      setTimeout(() => read.call(this, blob), 400)
    }
    const write = navigator.clipboard.writeText.bind(navigator.clipboard)
    let calls = 0
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: (value: string) => ++calls === 1
        ? new Promise<void>((_, reject) => setTimeout(() => reject(new Error('synthetic denial')), 400))
        : write(value),
    })
  })
  await page.goto('/tools/json-formatter')
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  const input = page.locator('#json-input')
  const output = page.locator('#json-output')
  const minify = page.getByRole('button', { name: 'Minify', exact: true })
  const copy = page.getByRole('button', { name: 'Copy', exact: true })
  await input.fill('{"old":1}')
  await minify.click()
  await copy.click()
  await input.fill('{"new":2}')
  await minify.click()
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('{"new":2}')
  await page.locator('input[type=file]').setInputFiles({
    name: 'old.json', mimeType: 'application/json', buffer: Buffer.from('{"oldFile":1}'),
  })
  await input.fill('{"latest":3}')
  await minify.click()
  await page.waitForTimeout(450) // wait deliberately for both injected late operations
  await expect(output).toHaveValue('{"latest":3}')
  await expect(page.getByText('Could not copy.', { exact: false })).toHaveCount(0)
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid-utf8.json', mimeType: 'application/json', buffer: Buffer.from([0x22, 0xff, 0x22]),
  })
  await expect(page.getByRole('alert')).toContainText('not valid UTF-8')
  await expect(output).toHaveValue('')
  await expect(copy).toBeDisabled()
})
