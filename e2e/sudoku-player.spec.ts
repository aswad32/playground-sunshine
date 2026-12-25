import { test, expect, type Page } from '@playwright/test'

const route = '/tools/sudoku-player'
const storageKey = 'ps-sudoku-player'
const solved = [
  '534678912',
  '672195348',
  '198342567',
  '859761423',
  '426853791',
  '713924856',
  '961537284',
  '287419635',
  '345286179',
].map(row => Array.from(row, Number))

async function pauseClock(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
}

async function seedAlmostSolved(page: Page) {
  const given = solved.map(row => [...row])
  given[0][0] = 0
  await page.addInitScript(({ storageKey, given }) => {
    if (localStorage.getItem(storageKey)) return
    localStorage.setItem(storageKey, JSON.stringify({
      given,
      board: given,
      notes: Array.from({ length: 9 }, () =>
        Array.from({ length: 9 }, () => Array(9).fill('')),
      ),
      difficulty: 'easy',
      elapsed: 12,
      won: false,
    }))
  }, { storageKey, given })
}

test.describe('Sudoku Player timer', () => {
  test('resumes after reloading an unfinished game', async ({ page }) => {
    await pauseClock(page)
    await page.goto(route)
    await expect.poll(() => page.evaluate(key => localStorage.getItem(key), storageKey)).not.toBeNull()

    const emptyCell = page.getByRole('gridcell').filter({ hasText: /^\s*$/ }).first()
    const name = await emptyCell.getAttribute('aria-label')
    const cell = page.getByRole('gridcell', { name: name! })
    await cell.click()
    await page.getByRole('button', { name: '1', exact: true }).click()
    await expect(cell).toHaveText('1')
    await page.clock.runFor(2000)
    await expect(page.getByText('00:02', { exact: true })).toBeVisible()

    await page.reload()
    await expect(cell).toHaveText('1')
    await expect(page.getByText('00:02', { exact: true })).toBeVisible()
    await page.clock.runFor(2000)
    await expect(page.getByText('00:04', { exact: true })).toBeVisible()

    // Ordinary undo must not restart an already-running interval.
    await page.clock.runFor(500)
    await cell.click()
    await page.getByRole('button', { name: '2', exact: true }).click()
    await expect(cell).toHaveText('2')
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(cell).toHaveText('1')
    await page.clock.runFor(500)
    await expect(page.getByText('00:05', { exact: true })).toBeVisible()
  })

  test('stays stopped after winning and reloading', async ({ page }) => {
    await pauseClock(page)
    await seedAlmostSolved(page)
    await page.goto(route)
    await expect(page.getByText('00:12', { exact: true })).toBeVisible()
    await page.getByRole('gridcell', { name: 'Row 1, column 1', exact: true }).click()
    await page.getByRole('button', { name: '5', exact: true }).click()
    await expect(page.getByText('Puzzle solved! 🎉')).toBeVisible()
    await page.clock.runFor(2000)
    await expect(page.getByText('00:12', { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.getByText('Puzzle solved! 🎉')).toBeVisible()
    await page.clock.runFor(2000)
    await expect(page.getByText('00:12', { exact: true })).toBeVisible()
  })

  test('resumes after undoing the winning move', async ({ page }) => {
    await pauseClock(page)
    await seedAlmostSolved(page)
    await page.goto(route)
    await expect(page.getByText('00:12', { exact: true })).toBeVisible()
    const cell = page.getByRole('gridcell', { name: 'Row 1, column 1', exact: true })
    await cell.click()
    await page.getByRole('button', { name: '5', exact: true }).click()
    await expect(page.getByText('Puzzle solved! 🎉')).toBeVisible()
    await page.clock.runFor(2000)
    await expect(page.getByText('00:12', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(cell).toHaveText('')
    await expect(page.getByText('Puzzle solved! 🎉')).not.toBeVisible()
    await page.clock.runFor(2000)
    await expect(page.getByText('00:14', { exact: true })).toBeVisible()
  })
})
