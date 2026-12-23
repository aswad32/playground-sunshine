import { test, expect } from '@playwright/test'

test('shows community attribution on home and tool pages without mobile overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/', '/tools/base64']) {
    await page.goto(path)
    const footer = page.locator('footer')
    await expect(footer.getByText('A Core Tenant Labs community project', { exact: true })).toBeVisible()
    await expect(footer.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
    await expect(footer.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms')
    await expect(footer.getByRole('link', { name: 'View source on GitHub' })).toHaveAttribute('href', 'https://github.com/aswad32/playground-sunshine')
    const bounds = await footer.evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth }))
    expect(bounds.scroll).toBeLessThanOrEqual(bounds.client)
  }
})
