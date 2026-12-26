import { test, expect } from '@playwright/test'

test('home has an accessible wordmark and locally loaded, decorative robot artwork', async ({ page }) => {
  await page.goto('/')
  const header = page.getByRole('banner')
  const home = header.getByRole('link', { name: 'Playground Sunshine', exact: true })
  await expect(home).toHaveAttribute('href', '/')
  await expect(home).toHaveCount(1)
  const mark = home.locator('img[src="/favicon.svg"]')
  const mascot = page.locator('main img[src="/sunshine-robot.svg"]')
  for (const img of [mark, mascot]) {
    await expect(img).toBeVisible()
    await expect(img).toHaveAttribute('alt', '')
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Playground Sunshine', exact: true })).toBeVisible()
  for (const [path, type] of [['/favicon.svg', 'image/svg+xml'], ['/favicon.ico', 'image/x-icon']]) {
    await expect(page.locator(`link[rel="icon"][href="${path}"]`)).toHaveAttribute('type', type)
    const decoded = await page.evaluate(async (src) => {
      const image = new window.Image()
      image.src = src
      await image.decode()
      return image.naturalWidth > 0 && image.naturalHeight > 0
    }, path)
    expect(decoded).toBe(true)
  }
})

test('long breadcrumb and logo remain fully visible at 320px and return home by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/tools/html-entity-encoder')
  const header = page.getByRole('banner')
  const home = header.getByRole('link', { name: 'Playground Sunshine', exact: true })
  const breadcrumb = header.getByRole('navigation', { name: 'Breadcrumb' })
  const current = breadcrumb.locator('[aria-current="page"]')
  await expect(current).toHaveText('HTML Entity Encoder / Decoder')
  await expect(breadcrumb.getByRole('link', { name: 'All Tools' })).toBeVisible()
  // Both labels must be entirely within the narrow viewport, not just present in the DOM.
  for (const el of [home, current]) {
    await expect(el).toBeVisible()
    const bounds = await el.evaluate((node) => {
      const rect = node.getBoundingClientRect()
      return { left: rect.left, right: rect.right, width: node.clientWidth, scrollWidth: node.scrollWidth }
    })
    expect(bounds.left).toBeGreaterThanOrEqual(0)
    expect(bounds.right).toBeLessThanOrEqual(320)
    expect(bounds.scrollWidth).toBeLessThanOrEqual(bounds.width)
  }
  await page.keyboard.press('Tab')
  await expect(home).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Playground Sunshine', level: 1 })).toBeVisible()
})
