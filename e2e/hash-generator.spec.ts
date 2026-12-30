import { createHash } from 'node:crypto'
import { test, expect, type Page } from '@playwright/test'
import { captureUnexpectedRequests } from './helpers/privacyRequests'

const sha = (algorithm: string, text: string) => createHash(algorithm).update(text).digest('hex')
const output = (page: Page) => page.locator('#hash-output')
const status = (page: Page) => page.locator('#checksum-status')
const expected = (page: Page) => page.getByLabel('Expected checksum (optional)')
const file = (page: Page) => page.locator('#hash-file')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function open(page: Page) {
  await page.goto('/tools/hash-generator')
  await expect(button(page, 'File')).toBeEnabled()
}

test('compares text checksum, validates hex, copies current digest and keeps input local', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  await page.waitForLoadState('networkidle')
  const marker = 'sunshine-hash-private-fixture-105'
  const requests = captureUnexpectedRequests(page, marker)
  const text = page.getByLabel('Input Text')
  await text.fill('hello')
  await expect(output(page)).toHaveValue(sha('sha256', 'hello'))
  await expected(page).fill('  ' + sha('sha256', 'hello').toUpperCase() + '\n')
  await expect(status(page)).toHaveText('Matches expected checksum.')
  await expected(page).fill('0'.repeat(64))
  await expect(status(page)).toHaveText('Does not match expected checksum.')
  await expected(page).fill('g'.repeat(64))
  await expect(status(page)).toHaveText('Invalid expected checksum for SHA-256.')
  await expected(page).fill('')
  await expect(status(page)).toBeEmpty()
  await button(page, 'Copy').click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(sha('sha256', 'hello'))
  await button(page, 'SHA-512').click()
  await expect(output(page)).toHaveValue(sha('sha512', 'hello'))
  await expected(page).fill(sha('sha512', 'hello'))
  await expect(status(page)).toHaveText('Matches expected checksum.')
  await text.evaluate(el => {
    el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    ;(el as HTMLTextAreaElement).value = '你好'
    el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
  })
  await expect(output(page)).toHaveCount(0)
  await expect(status(page)).toHaveText('Waiting for the current hash.')
  await text.dispatchEvent('compositionend')
  await expect(output(page)).toHaveValue(sha('sha512', '你好'))
  await expect(status(page)).toHaveText('Does not match expected checksum.')
  await text.fill(marker)
  await expect(output(page)).toHaveValue(sha('sha512', marker))
  await button(page, 'Clear').click()
  await expect(output(page)).toHaveCount(0)
  await expect(expected(page)).toHaveValue('')
  expect(requests).toEqual([])
})

test('rejects obsolete same-name file and algorithm results while a newer read remains busy', async ({ page }) => {
  await page.addInitScript(() => {
    const native = File.prototype.arrayBuffer
    const pending: (() => Promise<void>)[] = []
    Object.assign(window, { hashPending: pending, hashReads: 0 })
    File.prototype.arrayBuffer = function () {
      Object.assign(window, { hashReads: (window as unknown as { hashReads: number }).hashReads + 1 })
      return new Promise(resolve => pending.push(async () => { resolve(await native.call(this)) }))
    }
  })
  await open(page)
  await button(page, 'File').click()
  const select = (contents: string) => file(page).setInputFiles({ name: 'same.bin', mimeType: 'application/octet-stream', buffer: Buffer.from(contents) })
  const readCount = () => page.evaluate(() => (window as unknown as { hashReads: number }).hashReads)
  const release = () => page.evaluate(async () => {
    await (window as unknown as { hashPending: (() => Promise<void>)[] }).hashPending.shift()!()
    // Flush the native Web Crypto queue after this read.
    await crypto.subtle.digest('SHA-512', new Uint8Array())
  })
  await select('hello')
  await button(page, 'Generate Hash').click()
  await expect.poll(readCount).toBe(1)
  await select('world')
  await button(page, 'SHA-512').click()
  await expected(page).fill(sha('sha512', 'world'))
  await button(page, 'Generate Hash').click()
  await expect.poll(readCount).toBe(2)
  await release()
  await expect(button(page, 'Hashing...')).toBeDisabled()
  await expect(output(page)).toHaveCount(0)
  await expect(button(page, 'Copy')).toHaveCount(0)
  await expect(status(page)).toHaveText('Waiting for the current hash.')
  await release()
  await expect(output(page)).toHaveValue(sha('sha512', 'world'))
  await expect(status(page)).toHaveText('Matches expected checksum.')
  await expected(page).fill(sha('sha512', 'hello'))
  await expect(status(page)).toHaveText('Does not match expected checksum.')
  expect(await readCount()).toBe(2)
  await select('third')
  await button(page, 'Generate Hash').click()
  await expect.poll(readCount).toBe(3)
  await button(page, 'Clear').click()
  await release()
  await expect(output(page)).toHaveCount(0)
  await expect(button(page, 'Copy')).toHaveCount(0)
  await expect(status(page)).toBeEmpty()
})

test('hashes an empty file and fits a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await open(page)
  await button(page, 'File').click()
  await file(page).setInputFiles({ name: 'empty.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) })
  await button(page, 'Generate Hash').click()
  await expect(output(page)).toHaveValue(sha('sha256', ''))
  await expected(page).fill(sha('sha256', ''))
  await expect(status(page)).toHaveText('Matches expected checksum.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
