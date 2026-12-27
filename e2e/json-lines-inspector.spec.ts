import { expect, test } from '@playwright/test'

const route = '/tools/json-lines-inspector'
const marker = 'SYNTHETIC_PRIVATE_SENTINEL'

async function openTool(page: import('@playwright/test').Page) {
  await page.goto(route)
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
}

test('inspects CRLF, fixed physical-line diagnostics and explicit key disclosure without exposing values', async ({ page, context }) => {
  const logged: string[] = []
  page.on('console', message => logged.push(message.text()))
  page.on('pageerror', error => logged.push(error.message))
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openTool(page)
  const input = page.getByLabel('JSON Lines input')
  await input.fill(`{"firstKey":"${marker}"}\r\nnull\r\n\r\n{"oops":${marker}}\r\n{"lastKey":"escaped\\nnewline"}\r\n`)
  await page.getByRole('button', { name: 'Inspect', exact: true }).click()
  const output = page.getByRole('region', { name: 'Inspection results' })
  await expect(page.getByTestId('jsonl-total')).toHaveText('5')
  await expect(page.getByTestId('jsonl-parsed')).toHaveText('3')
  await expect(page.getByTestId('jsonl-invalid')).toHaveText('2')
  await expect(output).toContainText('Line 3: Blank line')
  await expect(output).toContainText('Line 4: Invalid JSON')
  await expect(output).not.toContainText(marker)
  await expect(output).not.toContainText('firstKey')
  await output.getByRole('button', { name: 'Show object keys (1)' }).first().click()
  await expect(output).toContainText('"firstKey"')
  await expect(output).not.toContainText('lastKey')
  await expect(output).not.toContainText(marker)
  await page.getByRole('button', { name: 'Copy summary' }).click()
  await expect(output).toContainText('Summary copied.')
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard).toContain('Line 4: Invalid JSON')
  expect(clipboard).not.toContain(marker)
  expect(clipboard).not.toContain('firstKey')
  expect(logged.join('\n')).not.toContain(marker)
  await input.fill('true')
  await expect(page.getByTestId('jsonl-total')).toHaveCount(0)
  await expect(output.getByRole('button', { name: 'Copy summary' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Inspect', exact: true }).click()
  await expect(page.getByTestId('jsonl-parsed')).toHaveText('1')
  await expect(output).toContainText('First parsed record: line 1 (boolean)')
})

test('actual chooser rejects corrupt UTF-8, BOM and oversized file; valid non-ASCII bytes stay local', async ({ page }) => {
  await openTool(page)
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', request => requests.push(request.url() + ' ' + (request.postData() ?? '')))
  const chooser = page.getByLabel('Open JSON Lines file')
  await chooser.setInputFiles({ name: 'good.jsonl', mimeType: 'text/plain', buffer: Buffer.from('"�(é"\nnull', 'utf8') })
  await expect(page.getByTestId('jsonl-parsed')).toHaveText('2')
  await chooser.setInputFiles({ name: 'invalid.jsonl', mimeType: 'text/plain', buffer: Buffer.from([0x22, 0xc3, 0x28, 0x22, 0x0a]) })
  await expect(page.getByRole('alert')).toContainText('File is not valid UTF-8.')
  await expect(page.getByTestId('jsonl-total')).toHaveCount(0)
  await chooser.setInputFiles({ name: 'bom.jsonl', mimeType: 'text/plain', buffer: Buffer.from([0xef, 0xbb, 0xbf, 0x7b, 0x7d]) })
  await expect(page.getByRole('alert')).toContainText('BOM')
  await expect(page.getByTestId('jsonl-total')).toHaveCount(0)
  // Instrument the real chooser: oversized bytes must never be read into memory.
  await page.evaluate(() => {
    const original = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = function () {
      if (this.size > 1024 * 1024) throw new Error('Unexpected oversized read')
      return original.call(this)
    }
  })
  await chooser.setInputFiles({ name: 'oversized.jsonl', mimeType: 'text/plain', buffer: Buffer.alloc(1024 * 1024 + 1) })
  await expect(page.getByRole('alert')).toContainText('1 MiB limit')
  await expect(page.getByTestId('jsonl-parsed')).toHaveCount(0)
  await chooser.setInputFiles({ name: 'synthetic.jsonl', mimeType: 'text/plain', buffer: Buffer.from(`"${marker}"\n`, 'utf8') })
  await expect(page.getByTestId('jsonl-parsed')).toHaveText('1')
  await expect(page.getByRole('region', { name: 'Inspection results' })).not.toContainText(marker)
  // No request is made by file selection or parsing; assert after the action completes.
  expect(requests).toEqual([])
})

test('a pending file read cannot overwrite a newer pasted result or Clear', async ({ page }) => {
  await openTool(page)
  await page.evaluate(() => {
    const original = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = async function () {
      const bytes = await original.call(this)
      await new Promise<void>(resolve => {
        ;(window as Window & { finishJsonlRead?: () => void }).finishJsonlRead = resolve
      })
      return bytes
    }
  })
  const chooser = page.getByLabel('Open JSON Lines file')
  const paste = page.getByLabel('JSON Lines input')
  await chooser.setInputFiles({ name: 'slow.jsonl', mimeType: 'text/plain', buffer: Buffer.from('{}\n[]') })
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'true')
  await page.waitForFunction(() => typeof (window as Window & { finishJsonlRead?: () => void }).finishJsonlRead === 'function')
  await paste.fill('false')
  await page.getByRole('button', { name: 'Inspect', exact: true }).click()
  await page.evaluate(() => (window as Window & { finishJsonlRead?: () => void }).finishJsonlRead?.())
  await expect(page.getByTestId('jsonl-parsed')).toHaveText('1')
  await expect(paste).toHaveValue('false')
  await expect(page.getByRole('region', { name: 'Inspection results' })).toContainText('(boolean)')
  await page.evaluate(() => { delete (window as Window & { finishJsonlRead?: () => void }).finishJsonlRead })
  await chooser.setInputFiles({ name: 'slow-again.jsonl', mimeType: 'text/plain', buffer: Buffer.from('null') })
  await page.waitForFunction(() => typeof (window as Window & { finishJsonlRead?: () => void }).finishJsonlRead === 'function')
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await page.evaluate(() => (window as Window & { finishJsonlRead?: () => void }).finishJsonlRead?.())
  await expect(paste).toHaveValue('')
  await expect(page.getByTestId('jsonl-parsed')).toHaveCount(0)
})

test('directory link, keyboard controls and 320px layout work', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  await page.getByRole('link', { name: /JSON Lines Inspector/ }).click()
  await expect(page.getByRole('heading', { name: 'JSON Lines Inspector' })).toBeVisible()
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  const input = page.getByLabel('JSON Lines input')
  await input.fill('{"' + 'long'.repeat(40) + '":0}')
  await page.getByRole('button', { name: 'Inspect', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('jsonl-parsed')).toHaveText('1')
  await page.getByRole('button', { name: 'Show object keys (1)' }).first().click()
  const widths = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(widths.scroll).toBeLessThanOrEqual(widths.width)
})
