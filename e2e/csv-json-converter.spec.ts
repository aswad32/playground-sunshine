import { test, expect } from '@playwright/test'

test.describe('CSV ↔ JSON Converter', () => {
  test('includes later columns and rejects invalid JSON rows without stale output', async ({ page }) => {
    await page.goto('/tools/csv-json-converter')
    await page.waitForLoadState('networkidle')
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
