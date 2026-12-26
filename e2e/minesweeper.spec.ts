import { test, expect, type Page } from '@playwright/test'

const route = '/tools/minesweeper'
const beginnerKey = 'ps-minesweeper-best-beginner'
const intermediateKey = 'ps-minesweeper-best-intermediate'
const expertKey = 'ps-minesweeper-best-expert'
const customKey = 'ps-minesweeper-best-custom'
const helpKey = 'ps-minesweeper-help-open'
const staticBuild = process.env.PLAYWRIGHT_STATIC === '1'

interface DeniedStorageAttempts {
  reads: string[]
  writes: string[]
  deniedAccess: number
}

function monitorErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type()) && /hydration|localStorage|SecurityError/i.test(message.text())) {
      errors.push(message.text())
    }
  })
  return errors
}

async function seedScores(page: Page, values: Record<string, string>) {
  await page.addInitScript(values => {
    if (sessionStorage.getItem('minesweeper-test-seeded')) return
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value)
    sessionStorage.setItem('minesweeper-test-seeded', 'true')
  }, values)
}

async function playCustomWin(page: Page) {
  await page.getByRole('button', { name: 'Custom', exact: true }).click()
  await page.getByLabel('Width (5–50)').fill('5')
  await page.getByLabel('Height (5–30)').fill('5')
  await page.getByLabel('Mines', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Row \d+, Column \d+, hidden$/ })).toHaveCount(25)
  // The seeded mine is at Row 1, Column 2; the flood-fill leaves the
  // isolated safe cell at Row 1, Column 1, which is the final click.
  await page.getByRole('button', { name: 'Row 5, Column 5, hidden', exact: true }).click()
  await page.getByRole('button', { name: 'Row 1, Column 1, hidden', exact: true }).click()
  await expect(page.getByText(/You win! Cleared in \d+s/)).toBeVisible()
}

async function deterministicGame(page: Page) {
  // With a fixed zero RNG and a bottom-right first click, the single Custom mine
  // is at Row 1, Column 2. No reliance on hidden in-page state or game internals.
  await page.addInitScript(() => { Math.random = () => 0 })
}

test('direct route includes the prerendered heading and complete initial board', async ({ request, page }) => {
  const errors = monitorErrors(page)
  const response = await request.get(route)
  expect(response.ok()).toBeTruthy()
  const html = await response.text()
  expect(html).toMatch(/<h1[^>]*>Minesweeper<\/h1>/)
  expect(html.match(/aria-label="Row \d+, Column \d+, hidden"/g)).toHaveLength(81)
  expect(html).not.toContain('Best time (Beginner):')
  await page.goto(route)
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'Minesweeper', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Row \d+, Column \d+, hidden$/ })).toHaveCount(81)
  await expect(page.getByText(/Best time \(/)).toHaveCount(0)
  await page.getByRole('button', { name: 'How to play' }).click()
  await expect(page.getByText('The board is a grid of covered tiles.', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})

test('restores per-difficulty scores, ignores corruption, updates a win immediately and persists on reload', async ({ page }) => {
  const errors = monitorErrors(page)
  await seedScores(page, { [beginnerKey]: '42', [intermediateKey]: '0', [expertKey]: '9oops', [customKey]: '999', [helpKey]: 'true' })
  await deterministicGame(page)
  await page.goto(route)
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  await expect(page.getByText('Best time (Beginner): 42s')).toBeVisible()
  await expect(page.getByText('The board is a grid of covered tiles.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Intermediate', exact: true }).click()
  await expect(page.getByText('Best time (Intermediate): 0s')).toBeVisible()
  await page.getByRole('button', { name: 'Expert', exact: true }).click()
  await expect(page.getByText(/Best time \(/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Custom', exact: true }).click()
  await expect(page.getByText('Best time (Custom): 999s')).toBeVisible()
  await playCustomWin(page)
  const score = await page.evaluate(key => localStorage.getItem(key), customKey)
  expect(score).toMatch(/^\d+$/)
  expect(Number(score)).toBeLessThan(999)
  await expect(page.getByText(`Best time (Custom): ${score}s`)).toBeVisible()
  await page.getByRole('button', { name: 'Beginner', exact: true }).click()
  await expect(page.getByText('Best time (Beginner): 42s')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Best time (Beginner): 42s')).toBeVisible()
  await page.getByRole('button', { name: 'Custom', exact: true }).click()
  await expect(page.getByText(`Best time (Custom): ${score}s`)).toBeVisible()
  expect(errors).toEqual([])
})

test('denied storage does not break help, winning or returning to a difficulty', async ({ page }) => {
  const errors = monitorErrors(page)
  await deterministicGame(page)
  await page.addInitScript(staticBuild => {
    const attempts: DeniedStorageAttempts = { reads: [], writes: [], deniedAccess: 0 }
    Object.defineProperty(window, '__minesweeperDeniedStorage', { value: attempts })
    function denied(): never { throw new DOMException('Storage unavailable', 'SecurityError') }
    // The real deploy has no Nuxt devtools. Exercise its complete storage
    // denial, including an exception merely accessing the Storage property.
    if (staticBuild) {
      Object.defineProperty(window, 'localStorage', {
        get() { attempts.deniedAccess++; return denied() },
      })
      return
    }
    // The development-only Nuxt devtools itself reads localStorage before the
    // page mounts. Deny our actual storage keys without breaking its bootstrap.
    const getItem = Storage.prototype.getItem
    const setItem = Storage.prototype.setItem
    Storage.prototype.getItem = function(key) {
      if (key.startsWith('ps-minesweeper-')) {
        attempts.reads.push(key)
        return denied()
      }
      return getItem.call(this, key)
    }
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith('ps-minesweeper-')) {
        attempts.writes.push(key)
        return denied()
      }
      return setItem.call(this, key, value)
    }
  }, staticBuild)
  await page.goto(route)
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  await page.getByRole('button', { name: 'How to play' }).click()
  await expect(page.getByText('The board is a grid of covered tiles.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'How to play' }).click()
  await expect(page.getByText('The board is a grid of covered tiles.', { exact: false })).toHaveCount(0)
  await playCustomWin(page)
  const best = page.getByText(/Best time \(Custom\): \d+s/)
  await expect(best).toBeVisible()
  const score = await best.innerText()
  await page.getByRole('button', { name: 'Beginner', exact: true }).click()
  await expect(best).toHaveCount(0)
  await page.getByRole('button', { name: 'Custom', exact: true }).click()
  await expect(best).toHaveText(score)
  const attempts = await page.evaluate(() => (window as Window & {
    __minesweeperDeniedStorage: DeniedStorageAttempts
  }).__minesweeperDeniedStorage)
  if (staticBuild) {
    // Four score reads and help read, two help writes, plus win read/write.
    expect(attempts.deniedAccess).toBeGreaterThanOrEqual(9)
  } else {
    expect(attempts.reads).toEqual(expect.arrayContaining([beginnerKey, intermediateKey, expertKey, customKey, helpKey]))
    expect(attempts.writes.filter(key => key === helpKey)).toHaveLength(2)
    expect(attempts.writes).toContain(customKey)
  }
  expect(errors).toEqual([])
})

test('a completed game does not overwrite a newer, faster stored score', async ({ page }) => {
  const errors = monitorErrors(page)
  await seedScores(page, { [beginnerKey]: '42' })
  await deterministicGame(page)
  await page.goto(route)
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 })
  await expect(page.getByText('Best time (Beginner): 42s')).toBeVisible()
  // With the seeded RNG and this safe first click, Row 1 Column 1 is an
  // isolated safe numbered cell, so it can be revealed to finish the game.
  await page.getByRole('button', { name: 'Row 9, Column 9, hidden', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Row 1, Column 1, hidden', exact: true })).toBeVisible()
  await expect(page.getByText('001', { exact: true })).toBeVisible()
  // Simulate a better score saved by another tab while our game is in progress.
  await page.evaluate(key => localStorage.setItem(key, '0'), beginnerKey)
  await page.getByRole('button', { name: 'Row 1, Column 1, hidden', exact: true }).click()
  await expect(page.getByText(/You win! Cleared in [1-9]\d*s/)).toBeVisible()
  await expect(page.getByText('Best time (Beginner): 0s')).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), beginnerKey)).toBe('0')
  expect(errors).toEqual([])
})
