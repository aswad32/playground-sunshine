import { test, expect, type Page } from '@playwright/test'
import { captureUnexpectedRequests } from './helpers/privacyRequests'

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


const linkedStorageKey = 'ps-sudoku-player-linked'
const almostSolvedLink = solved.flat().map((digit, index) => index === 0 ? 0 : digit).join('')
const differentLink = solved.flat().map((digit, index) => index === 1 ? 0 : digit).join('')
const cellAt = (page: Page, index: number) => page.getByRole('gridcell', {
  name: 'Row ' + (Math.floor(index / 9) + 1) + ', column ' + (index % 9 + 1), exact: true,
})
async function savedGame(page: Page, key: string) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), key)
}
async function readyGame(page: Page) {
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
}

test.describe('linked Sudoku games', () => {
  test('actual Generator Play link resumes edits, pencil notes and time without replacing standalone progress', async ({ page }) => {
    await page.goto(route)
    await readyGame(page)
    const standalone = await savedGame(page, storageKey)
    const firstBareEmpty = standalone.given.flat().indexOf(0)
    await cellAt(page, firstBareEmpty).click()
    await page.getByRole('button', { name: '3', exact: true }).click()
    await expect(cellAt(page, firstBareEmpty)).toHaveText('3')
    await page.goto('/tools/sudoku-generator')
    const play = page.getByRole('link', { name: 'Play this puzzle' })
    await expect(play).toHaveAttribute('href', /\?puzzle=[0-9]{81}$/)
    const plainBefore = await savedGame(page, storageKey)
    const href = (await play.getAttribute('href'))!
    const puzzle = new URL(href, page.url()).searchParams.get('puzzle')!
    await play.click()
    await expect(page).toHaveURL(new RegExp('puzzle=' + puzzle))
    await readyGame(page)
    await page.waitForTimeout(1200) // allow initial Nuxt asset/metadata prefetch to finish before game-action accounting
    await page.waitForLoadState('networkidle')
    const requests = captureUnexpectedRequests(page, puzzle)
    const empties = Array.from(puzzle).flatMap((digit, index) => digit === '0' ? [index] : [])
    const first = cellAt(page, empties[0]!)
    const second = cellAt(page, empties[1]!)
    await first.click()
    await page.getByRole('button', { name: '4', exact: true }).click()
    await second.click()
    await page.getByRole('button', { name: /Pencil marks/ }).click()
    await page.getByRole('button', { name: '7', exact: true }).click()
    await expect(first).toHaveText('4')
    await expect(second).toHaveText(/\b7\b/)
    await expect.poll(async () => (await savedGame(page, linkedStorageKey)).elapsed).toBeGreaterThan(0)
    const before = await savedGame(page, linkedStorageKey)
    expect(before.given.flat().join('')).toBe(puzzle)
    expect(await savedGame(page, storageKey)).toEqual(plainBefore)
    expect(requests).toEqual([])
    await page.reload()
    await readyGame(page)
    await expect(first).toHaveText('4')
    await expect(second).toHaveText(/\b7\b/)
    await expect.poll(async () => (await savedGame(page, linkedStorageKey)).elapsed).toBeGreaterThanOrEqual(before.elapsed)
    expect(await savedGame(page, storageKey)).toEqual(plainBefore)
    await page.getByRole('button', { name: 'New puzzle', exact: true }).click()
    await expect(page).not.toHaveURL(new RegExp('puzzle=' + puzzle))
    await readyGame(page)
    const replacement = new URL(page.url()).searchParams.get('puzzle')!
    await page.goBack()
    await expect(page).toHaveURL(/sudoku-generator/)
    await page.goForward()
    await expect(page).toHaveURL(new RegExp('puzzle=' + replacement))
    await readyGame(page)
    expect((await savedGame(page, linkedStorageKey)).given.flat().join('')).toBe(replacement)
    expect(await savedGame(page, storageKey)).toEqual(plainBefore)
    await page.goto(route)
    await readyGame(page)
    await expect(cellAt(page, firstBareEmpty)).toHaveText('3')
    expect((await savedGame(page, storageKey)).given).toEqual(plainBefore.given)
  })

  test('matches normalized givens, restores completed timer and never cross-restores a different link', async ({ page }) => {
    await pauseClock(page)
    await page.goto(route + '?puzzle=' + almostSolvedLink)
    await readyGame(page)
    await page.clock.runFor(2000)
    await cellAt(page, 0).click()
    await page.getByRole('button', { name: '5', exact: true }).click()
    await expect(page.getByText('Puzzle solved! 🎉')).toBeVisible()
    await expect(page.getByText('00:02', { exact: true })).toBeVisible()
    await page.goto(route + '?puzzle=' + almostSolvedLink.replace('0', '.'))
    await readyGame(page)
    await expect(page.getByText('Puzzle solved! 🎉')).toBeVisible()
    await page.clock.runFor(2000)
    await expect(page.getByText('00:02', { exact: true })).toBeVisible()
    await page.goto(route + '?puzzle=' + differentLink)
    await readyGame(page)
    await expect(page.getByText('Puzzle solved! 🎉')).toHaveCount(0)
    await expect(cellAt(page, 0)).toHaveText('5')
    await expect(cellAt(page, 1)).toHaveText('')
    await expect(page.getByText('00:00', { exact: true })).toBeVisible()
    expect((await savedGame(page, linkedStorageKey)).given.flat().join('')).toBe(differentLink)
    expect(await savedGame(page, storageKey)).toBeNull()
  })

  test('explicit New puzzle and difficulty selection update the linked URL and survive reload', async ({ page }) => {
    await pauseClock(page)
    await page.goto(route + '?puzzle=' + almostSolvedLink)
    await readyGame(page)
    await page.getByRole('button', { name: 'New puzzle', exact: true }).click()
    await expect(page).not.toHaveURL(new RegExp('puzzle=' + almostSolvedLink))
    const next = new URL(page.url()).searchParams.get('puzzle')!
    expect(next).toMatch(/^[0-9]{81}$/)
    const nextGame = await savedGame(page, linkedStorageKey)
    expect(nextGame.given.flat().join('')).toBe(next)
    await page.reload()
    await readyGame(page)
    expect(await savedGame(page, linkedStorageKey)).toEqual(nextGame)
    await page.getByRole('button', { name: /^hard$/i }).click()
    await expect(page).not.toHaveURL(new RegExp('puzzle=' + next))
    const hard = await savedGame(page, linkedStorageKey)
    expect(hard.difficulty).toBe('hard')
    expect(hard.given.flat().join('')).toBe(new URL(page.url()).searchParams.get('puzzle'))
    const firstEmpty = hard.given.flat().indexOf(0)
    await cellAt(page, firstEmpty).click()
    await page.getByRole('button', { name: '8', exact: true }).click()
    await page.reload()
    await readyGame(page)
    await expect(cellAt(page, firstEmpty)).toHaveText('8')
    expect((await savedGame(page, linkedStorageKey)).difficulty).toBe('hard')
    expect(await savedGame(page, storageKey)).toBeNull()
  })

  test('invalid links and malformed saves do not crash or disclose another linked game', async ({ page }) => {
    await pauseClock(page)
    await page.goto(route + '?puzzle=' + almostSolvedLink)
    await readyGame(page)
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ given: [], board: [] })), linkedStorageKey)
    await page.reload()
    await readyGame(page)
    await expect(cellAt(page, 0)).toHaveText('')
    const linkedBefore = await savedGame(page, linkedStorageKey)
    await page.goto(route + '?puzzle=' + '1'.repeat(81))
    await readyGame(page)
    expect((await savedGame(page, storageKey)).given.flat().join('')).not.toBe('1'.repeat(81))
    expect(await savedGame(page, linkedStorageKey)).toEqual(linkedBefore)
  })

  test('storage denied still allows linked play and the board fits 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.addInitScript(keys => {
      const read = Storage.prototype.getItem
      const write = Storage.prototype.setItem
      Storage.prototype.getItem = function (key) {
        if (keys.includes(key)) throw new DOMException('Synthetic denial', 'SecurityError')
        return read.call(this, key)
      }
      Storage.prototype.setItem = function (key, value) {
        if (keys.includes(key)) throw new DOMException('Synthetic denial', 'SecurityError')
        return write.call(this, key, value)
      }
    }, [storageKey, linkedStorageKey])
    await page.goto(route + '?puzzle=' + almostSolvedLink)
    await readyGame(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await cellAt(page, 0).click()
    await page.getByRole('button', { name: '4', exact: true }).click()
    await expect(cellAt(page, 0)).toHaveText('4')
    await page.getByRole('button', { name: 'New puzzle', exact: true }).click()
    await expect(page).not.toHaveURL(new RegExp('puzzle=' + almostSolvedLink))
    await page.reload()
    await readyGame(page)
    await expect(page.getByRole('gridcell')).toHaveCount(81)
  })

  test('an older linked tab cannot replace a newer unrelated linked slot on timer tick', async ({ page, context }) => {
    await pauseClock(page)
    await page.goto(route + '?puzzle=' + almostSolvedLink)
    await readyGame(page)
    const newer = await context.newPage()
    await pauseClock(newer)
    await newer.goto(route + '?puzzle=' + differentLink)
    await readyGame(newer)
    await page.clock.runFor(2000)
    expect((await savedGame(newer, linkedStorageKey)).given.flat().join('')).toBe(differentLink)
    await newer.close()
  })
})
