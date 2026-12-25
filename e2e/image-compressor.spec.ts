import { test, expect, type Page } from '@playwright/test'

async function pngFixture(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 8
    canvas.height = 4
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#123456'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  return { name: 'valid.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

test.describe('Image Compressor / Resizer recovery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/image-compressor')
    await page.waitForLoadState('networkidle')
  })

  test('recovers from corrupt JPEG data and downloads a valid replacement', async ({ page }) => {
    const input = page.locator('input[type=file]')
    const compress = page.getByRole('button', { name: 'Compress / Resize' })
    const download = page.getByRole('button', { name: 'Download' })
    const fixture = await pngFixture(page)

    await input.setInputFiles(fixture)
    await compress.click()
    await expect(download).toBeVisible()

    // Valid MIME type, but the bytes cannot be decoded as an image.
    await input.setInputFiles({
      name: 'broken.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from([0xff, 0xd8, 0xff]),
    })
    await compress.click()
    await expect(page.getByRole('alert')).toContainText('Unable to compress this image')
    await expect(download).toHaveCount(0)
    await expect(compress).toBeEnabled()

    await input.setInputFiles(fixture)
    await compress.click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByAltText('Compressed image preview')).toBeVisible()
    await expect(page.getByText('8×4', { exact: true })).toBeVisible()
    const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
    expect(file.suggestedFilename()).toBe('compressed.png')
    expect(await file.failure()).toBeNull()
  })

  test('encoder failure clears the old result and permits a retry', async ({ page }) => {
    const input = page.locator('input[type=file]')
    const compress = page.getByRole('button', { name: 'Compress / Resize' })
    const download = page.getByRole('button', { name: 'Download' })

    await input.setInputFiles(await pngFixture(page))
    await compress.click()
    await expect(download).toBeVisible()

    // Simulate one browser canvas encoder failure, then restore native behavior.
    await page.evaluate(() => {
      const original = HTMLCanvasElement.prototype.toBlob
      HTMLCanvasElement.prototype.toBlob = function (callback) {
        HTMLCanvasElement.prototype.toBlob = original
        callback(null)
      }
    })
    await compress.click()
    await expect(page.getByRole('alert')).toContainText('Unable to compress this image')
    await expect(download).toHaveCount(0)
    await expect(compress).toBeEnabled()

    await compress.click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(download).toBeVisible()
  })

  test('ignores an earlier encode after selecting a new image or clearing', async ({ page }) => {
    const input = page.locator('input[type=file]')
    const compress = page.getByRole('button', { name: 'Compress / Resize' })
    const download = page.getByRole('button', { name: 'Download' })
    const clear = page.getByRole('button', { name: 'Clear' })
    const fixture = await pngFixture(page)

    async function delayNextEncode() {
      await page.evaluate(() => {
        const original = HTMLCanvasElement.prototype.toBlob
        HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
          HTMLCanvasElement.prototype.toBlob = original
          original.call(this, (blob) => {
            Object.assign(window, { releaseImageEncode: () => callback(blob) })
          }, type, quality)
        }
      })
    }
    async function waitForEncode() {
      await page.waitForFunction(() => 'releaseImageEncode' in window)
    }
    async function releaseEncode() {
      await page.evaluate(async () => {
        const state = window as Window & { releaseImageEncode?: () => void }
        state.releaseImageEncode!()
        delete state.releaseImageEncode
        // Let the resolved promise and Vue render settle before checking output.
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      })
    }

    await input.setInputFiles(fixture)
    await delayNextEncode()
    await compress.click()
    await waitForEncode()
    await expect(page.getByRole('button', { name: 'Processing…' })).toBeDisabled()

    await input.setInputFiles({ ...fixture, name: 'replacement.png' })
    await page.getByLabel('Width (px)').fill('4')
    await compress.click()
    await expect(page.getByText('4×2', { exact: true })).toBeVisible()
    await releaseEncode()
    await expect(page.getByText('4×2', { exact: true })).toBeVisible()
    await expect(download).toBeVisible()

    await delayNextEncode()
    await compress.click()
    await waitForEncode()
    await clear.click()
    await releaseEncode()
    await expect(download).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)

    await input.setInputFiles(fixture)
    await expect(compress).toBeEnabled()
    await compress.click()
    await expect(page.getByText('8×4', { exact: true })).toBeVisible()
  })
})
