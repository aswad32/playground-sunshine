import { test, expect, type Page } from '@playwright/test'

async function openConverter(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.goto('/tools/json-toon-converter')
  await page.waitForLoadState('networkidle')
}

const comparison = (page: Page) => page.getByText(/(?:fewer chars|more chars|same size)$/)
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

test.describe('JSON ↔ TOON Converter result integrity', () => {
  test('clears stale output immediately and recovers from invalid JSON', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await openConverter(page)
    const json = page.getByPlaceholder('Paste or type JSON here…')
    const toon = page.getByPlaceholder('TOON output appears here, or paste TOON to convert to JSON…')
    const copyJson = page.getByRole('button', { name: 'Copy JSON' })
    const copyToon = page.getByRole('button', { name: 'Copy TOON' })
    const copyPrompt = page.getByRole('button', { name: 'Copy as prompt block' })
    const swap = page.getByRole('button', { name: 'Swap' })

    await json.fill('{"alpha":1}')
    await page.clock.runFor(300)
    await expect(toon).toHaveValue('alpha: 1')
    await expect(comparison(page)).toHaveText('✓ 27% fewer chars')
    await copyPrompt.click()
    await expect.poll(() => clipboard(page)).toBe('```toon\nalpha: 1\n```')

    const invalidJson = '{"alpha":'
    await json.fill(invalidJson)
    // No debounce advance: the previous output and all generated-result actions
    // must already be unavailable.
    await expect(toon).toHaveValue('')
    await expect(comparison(page)).toHaveCount(0)
    await expect(copyToon).toBeDisabled()
    await expect(copyPrompt).toBeDisabled()
    await expect(swap).toBeDisabled()
    await expect(copyJson).toBeEnabled()
    await page.clock.runFor(300)
    await expect(page.getByRole('alert')).toContainText('valid JSON')
    await expect(toon).toHaveValue('')
    await expect(copyPrompt).toBeDisabled()
    await expect(comparison(page)).toHaveCount(0)
    await copyJson.click()
    await expect.poll(() => clipboard(page)).toBe(invalidJson)

    await json.fill('{"beta":"second"}')
    await page.clock.runFor(300)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(toon).toHaveValue('beta: second')
    await expect(comparison(page)).toBeVisible()
    await copyToon.click()
    await expect.poll(() => clipboard(page)).toBe('beta: second')
    await copyPrompt.click()
    await expect.poll(() => clipboard(page)).toBe('```toon\nbeta: second\n```')
    await expect(swap).toBeEnabled()
    await swap.click()
    await page.clock.runFor(300)
    await expect(json).toHaveValue('{\n  "beta": "second"\n}')
    await expect(comparison(page)).toBeVisible()
  })

  test('reverse conversion exposes raw TOON but not invalid generated JSON or prompt', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await openConverter(page)
    const json = page.getByPlaceholder('Paste or type JSON here…')
    const toon = page.getByPlaceholder('TOON output appears here, or paste TOON to convert to JSON…')
    const copyJson = page.getByRole('button', { name: 'Copy JSON' })
    const copyToon = page.getByRole('button', { name: 'Copy TOON' })
    const copyPrompt = page.getByRole('button', { name: 'Copy as prompt block' })

    await toon.fill('alpha: first')
    await page.clock.runFor(300)
    await expect(json).toHaveValue('{\n  "alpha": "first"\n}')
    await expect(comparison(page)).toBeVisible()

    // The decoder rejects this declared row count mismatch.
    const invalidToon = 'rows[3]{id,name}:\n  1,foo\n  2,bar'
    await toon.fill(invalidToon)
    await expect(json).toHaveValue('')
    await expect(copyJson).toBeDisabled()
    await expect(copyPrompt).toBeDisabled()
    await expect(copyToon).toBeEnabled()
    await expect(comparison(page)).toHaveCount(0)
    await page.clock.runFor(300)
    await expect(page.getByRole('alert')).toContainText('valid TOON')
    await expect(json).toHaveValue('')
    await expect(copyJson).toBeDisabled()
    await expect(copyPrompt).toBeDisabled()
    await expect(comparison(page)).toHaveCount(0)
    await copyToon.click()
    await expect.poll(() => clipboard(page)).toBe(invalidToon)

    await toon.fill('beta: second')
    await page.clock.runFor(300)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(json).toHaveValue('{\n  "beta": "second"\n}')
    await expect(comparison(page)).toBeVisible()
    await copyJson.click()
    await expect.poll(() => clipboard(page)).toBe('{\n  "beta": "second"\n}')
    await copyPrompt.click()
    await expect.poll(() => clipboard(page)).toBe('```toon\nbeta: second\n```')
  })

  test('uses current textarea text even during IME composition', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await openConverter(page)
    const json = page.getByPlaceholder('Paste or type JSON here…')
    const toon = page.getByPlaceholder('TOON output appears here, or paste TOON to convert to JSON…')
    const copyJson = page.getByRole('button', { name: 'Copy JSON' })
    const copyPrompt = page.getByRole('button', { name: 'Copy as prompt block' })

    await json.fill('{"alpha":1}')
    await page.clock.runFor(300)
    await expect(toon).toHaveValue('alpha: 1')
    await json.dispatchEvent('compositionstart')
    await json.evaluate((element) => {
      const field = element as HTMLTextAreaElement
      field.value = '{"ime":'
      field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    })
    await expect(toon).toHaveValue('')
    await expect(copyPrompt).toBeDisabled()
    await page.clock.runFor(300)
    await expect(page.getByRole('alert')).toContainText('valid JSON')
    await expect(toon).toHaveValue('')
    await expect(comparison(page)).toHaveCount(0)
    await expect(copyPrompt).toBeDisabled()
    await copyJson.click()
    await expect.poll(() => clipboard(page)).toBe('{"ime":')

    await json.evaluate((element) => {
      const field = element as HTMLTextAreaElement
      field.value = '{"ime":"finished"}'
      field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
      // Clicking Copy may already end composition on blur. Emit the final
      // native input as well, as browsers do when the committed value changes.
      field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: false }))
    })
    await page.clock.runFor(300)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(toon).toHaveValue('ime: finished')
    await expect(copyPrompt).toBeEnabled()
  })

  test('only the latest direction converts; clear cancels pending work', async ({ page }) => {
    await openConverter(page)
    const json = page.getByPlaceholder('Paste or type JSON here…')
    const toon = page.getByPlaceholder('TOON output appears here, or paste TOON to convert to JSON…')

    await json.fill('{"old":true}')
    await page.clock.runFor(100)
    await toon.fill('new: true')
    await page.clock.runFor(200) // Original JSON conversion would now be due.
    await expect(json).toHaveValue('')
    await expect(comparison(page)).toHaveCount(0)
    await page.clock.runFor(100)
    await expect(json).toHaveValue('{\n  "new": true\n}')
    await expect(toon).toHaveValue('new: true')

    await json.fill('{"discard":true}')
    await page.getByRole('button', { name: 'Clear' }).click()
    await page.clock.runFor(600)
    await expect(json).toHaveValue('')
    await expect(toon).toHaveValue('')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(comparison(page)).toHaveCount(0)
    for (const name of ['Copy JSON', 'Copy TOON', 'Copy as prompt block', 'Swap']) {
      await expect(page.getByRole('button', { name })).toBeDisabled()
    }
  })
})
