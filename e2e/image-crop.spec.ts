import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'

async function cropFixture(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 800
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 800, 800)
    // Distinct edge colors and a centered circle reveal trimming and distortion.
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 800, 200)
    ctx.fillStyle = '#0000ff'
    ctx.fillRect(0, 600, 800, 200)
    ctx.fillStyle = '#ffff00'
    ctx.fillRect(0, 0, 100, 800)
    ctx.fillStyle = '#ff00ff'
    ctx.fillRect(700, 0, 100, 800)
    ctx.fillStyle = '#00aa00'
    ctx.beginPath()
    ctx.arc(400, 400, 80, 0, Math.PI * 2)
    ctx.fill()
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  return { name: 'crop-fixture.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

async function inspectDownload(page: Page) {
  const preview = page.getByAltText('Compressed image preview')
  await expect(preview).toBeVisible()
  const previewURL = (await preview.getAttribute('src'))!
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('compressed.png')
  expect(await download.failure()).toBeNull()
  const base64 = (await readFile(await download.path())).toString('base64')
  return page.evaluate(async ({ previewURL, base64 }) => {
    const previewBytes = new Uint8Array(await (await fetch(previewURL)).arrayBuffer())
    const bytes = Uint8Array.from(atob(base64), byte => byte.charCodeAt(0))
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const { width, height } = image
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    image.close()
    const { data } = ctx.getImageData(0, 0, width, height)
    let minX = width, minY = height, maxX = -1, maxY = -1
    const markers = { red: false, blue: false, yellow: false, magenta: false }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!]
        if (r < 60 && g > 120 && b < 60) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x)
          minY = Math.min(minY, y); maxY = Math.max(maxY, y)
        }
        if (r > 240 && g < 15 && b < 15) markers.red = true
        if (r < 15 && g < 15 && b > 240) markers.blue = true
        if (r > 240 && g > 240 && b < 15) markers.yellow = true
        if (r > 240 && g < 15 && b > 240) markers.magenta = true
      }
    }
    return {
      width, height, markers,
      circleWidth: maxX - minX + 1, circleHeight: maxY - minY + 1,
      centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2,
      previewMatches: bytes.length === previewBytes.length && bytes.every((byte, i) => byte === previewBytes[i]),
    }
  }, { previewURL, base64 })
}

test.describe('Image Compressor exact-size crop', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/image-compressor')
    await page.waitForLoadState('networkidle')
    await page.locator('input[type=file]').setInputFiles(await cropFixture(page))
  })

  test('downloads an exact centered landscape, portrait and equal-ratio crop', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const crop = page.getByRole('checkbox', { name: 'Crop to exact size' })
    const aspect = page.getByRole('checkbox', { name: 'Maintain aspect ratio' })
    await expect(crop).not.toBeChecked()
    await expect(aspect).toBeChecked()
    await crop.check()
    await expect(aspect).toBeDisabled()

    const targets = [
      { width: 400, height: 100, markers: { red: false, blue: false, yellow: true, magenta: true } },
      { width: 100, height: 400, markers: { red: true, blue: true, yellow: false, magenta: false } },
      { width: 400, height: 400, markers: { red: true, blue: true, yellow: true, magenta: true } },
    ]
    for (const target of targets) {
      await page.getByLabel('Width (px)').fill(String(target.width))
      await page.getByLabel('Height (px)').fill(String(target.height))
      await page.getByRole('button', { name: 'Compress / Resize' }).click()
      await expect(page.getByText(`${target.width}×${target.height}`, { exact: true })).toBeVisible()
      const actual = await inspectDownload(page)
      expect(actual.width).toBe(target.width)
      expect(actual.height).toBe(target.height)
      expect(actual.markers).toEqual(target.markers)
      expect(actual.circleWidth).toBeGreaterThanOrEqual(78)
      expect(actual.circleWidth).toBeLessThanOrEqual(82)
      expect(Math.abs(actual.circleWidth - actual.circleHeight)).toBeLessThanOrEqual(1)
      expect(Math.abs(actual.centerX - (target.width - 1) / 2)).toBeLessThanOrEqual(1)
      expect(Math.abs(actual.centerY - (target.height - 1) / 2)).toBeLessThanOrEqual(1)
      expect(actual.previewMatches).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  })

  test('validates missing and fractional crop sizes while keeping normal resizing and stretching', async ({ page }) => {
    const crop = page.getByRole('checkbox', { name: 'Crop to exact size' })
    const aspect = page.getByRole('checkbox', { name: 'Maintain aspect ratio' })
    const width = page.getByLabel('Width (px)')
    const height = page.getByLabel('Height (px)')
    const action = page.getByRole('button', { name: 'Compress / Resize' })
    const download = page.getByRole('button', { name: 'Download' })

    await width.fill('160')
    await action.click()
    await expect(page.getByText('160×160', { exact: true })).toBeVisible()
    await expect(download).toBeVisible()
    await height.fill('90')
    await expect(download).toHaveCount(0)
    await action.click()
    await expect(page.getByText('160×160', { exact: true })).toBeVisible()
    await aspect.uncheck()
    await action.click()
    await expect(page.getByText('160×90', { exact: true })).toBeVisible()

    await crop.check()
    await height.fill('')
    await action.click()
    await expect(page.getByRole('alert')).toContainText('Enter both width and height as positive whole numbers to crop.')
    await expect(download).toHaveCount(0)
    await expect(action).toBeEnabled()
    await height.fill('90.5')
    await action.click()
    await expect(page.getByRole('alert')).toContainText('Enter both width and height as positive whole numbers to crop.')
    await expect(download).toHaveCount(0)
    // Canvas width is an unsigned long: never claim that a wrapped dimension is exact.
    await width.fill('4294967297')
    await height.fill('1')
    await action.click()
    await expect(page.getByRole('alert')).toContainText('Unable to compress this image')
    await expect(download).toHaveCount(0)
    await expect(action).toBeEnabled()

    await width.fill('160')
    await height.fill('90')
    await action.click()
    await expect(page.getByText('160×90', { exact: true })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(download).toBeVisible()

    await crop.uncheck()
    await expect(aspect).not.toBeChecked()
    await expect(aspect).toBeEnabled()
    await crop.check()
    await page.getByRole('button', { name: 'Clear' }).click()
    await page.locator('input[type=file]').setInputFiles(await cropFixture(page))
    await expect(crop).not.toBeChecked()
    await action.click()
    await expect(page.getByText('800×800', { exact: true })).toBeVisible()
  })

  test('changing dimensions during an encode discards the obsolete crop', async ({ page }) => {
    const width = page.getByLabel('Width (px)')
    const height = page.getByLabel('Height (px)')
    const action = page.getByRole('button', { name: 'Compress / Resize' })
    const download = page.getByRole('button', { name: 'Download' })
    await page.getByRole('checkbox', { name: 'Crop to exact size' }).check()
    await width.fill('400')
    await height.fill('100')

    await page.evaluate(() => {
      const original = HTMLCanvasElement.prototype.toBlob
      HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
        HTMLCanvasElement.prototype.toBlob = original
        original.call(this, blob => {
          Object.assign(window, { releaseCropEncode: () => callback(blob) })
        }, type, quality)
      }
    })
    await action.click()
    await page.waitForFunction(() => 'releaseCropEncode' in window)
    await expect(page.getByRole('button', { name: 'Processing…' })).toBeDisabled()
    await width.fill('200')
    await expect(action).toBeEnabled()
    await action.click()
    await expect(page.getByText('200×100', { exact: true })).toBeVisible()
    await page.evaluate(async () => {
      const state = window as Window & { releaseCropEncode?: () => void }
      state.releaseCropEncode!()
      delete state.releaseCropEncode
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    })
    await expect(page.getByText('200×100', { exact: true })).toBeVisible()
    await expect(page.getByText('400×100', { exact: true })).toHaveCount(0)
    await expect(download).toBeVisible()
  })
})
