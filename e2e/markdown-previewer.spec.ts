import { test, expect } from '@playwright/test'

const probe = 'https://md-resource-probe.invalid'

test('preview makes no automatic resource requests, including while sanitizing and copying HTML', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const attempts: string[] = []
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Intercept and abort every non-local request and the synthetic same-origin
  // URL before any network contact. Only deliberately clicked link is fulfilled.
  await context.route('**/*', async route => {
    const url = route.request().url()
    if (new URL(url).origin !== origin || url.includes('/__md-resource-probe')) {
      attempts.push(url)
      if (url === `${probe}/intentional-link`) {
        await route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Intentional navigation</h1>' })
      } else {
        await route.abort()
      }
    } else {
      await route.continue()
    }
  })
  await page.goto('/tools/markdown-previewer')
  const input = page.getByLabel('Markdown', { exact: true })
  const preview = page.getByLabel('Rendered Markdown preview')
  // Seeing the default rendered sample means the mounted handlers are ready.
  await expect(preview.getByRole('heading', { name: 'Hello, Markdown!' })).toBeVisible()
  const source = [
    '# Resource safety',
    '**Bold** and `code`',
    '![Markdown image](' + probe + '/markdown.png)',
    '<img src="' + probe + '/raw.png" alt="Raw image"><img srcset="' + probe + '/set.png 1x" alt="Srcset image">',
    '<picture><source srcset="' + probe + '/picture.png"><img alt="Picture image" src="/__md-resource-probe.png"></picture>',
    '<div style="background-image:url(' + probe + '/style.png)">Style text</div>',
    '<svg><image href="' + probe + '/svg.png"></image></svg>',
    '<video poster="' + probe + '/poster.png" autoplay><source src="' + probe + '/movie.mp4"></video><audio autoplay src="' + probe + '/audio.mp3"></audio>',
    '<iframe src="' + probe + '/frame"></iframe><object data="' + probe + '/object"></object><embed src="' + probe + '/embed">',
    '<link rel="prefetch" href="' + probe + '/prefetch"><style>div{background:url(' + probe + '/stylesheet.png)}</style>',
    '<table background="' + probe + '/table.png"><tr><td>Cell</td></tr></table><input type="image" src="' + probe + '/input.png">',
    '<img src="/__md-resource-probe.png" alt="Local path" onerror="document.body.dataset.mdProbe=1">',
    '<a href="javascript:document.body.dataset.mdProbe=2">Unsafe link</a>',
    '<a href="' + probe + '/intentional-link" ping="' + probe + '/ping">Intentional link</a>',
  ].join('\n\n')
  await input.fill(source)
  await expect(preview.getByRole('heading', { name: 'Resource safety' })).toBeVisible()
  await expect(preview.locator('strong')).toHaveText('Bold')
  await expect(preview.locator('code')).toHaveText('code')
  await expect(preview).toContainText('[Image: Markdown image (not loaded)]')
  await expect(preview).toContainText('[Image: Raw image (not loaded)]')
  await expect(preview).toContainText('[Image: Srcset image (not loaded)]')
  await expect(preview).toContainText('[Image: Picture image (not loaded)]')
  await expect(preview).toContainText('[Image: Local path (not loaded)]')
  await expect(preview.locator('img, video, audio, source, svg, iframe, object, embed, link, style, input, [style], [src], [srcset], [poster], [background], [ping], [onerror]')).toHaveCount(0)
  await expect(preview.getByText('Unsafe link')).not.toHaveAttribute('href', /javascript:/i)
  // Clipboard behavior remains intentional: export includes sanitized images
  // without activating them in this app; raw Markdown stays exactly as entered.
  await page.getByRole('button', { name: 'Copy HTML' }).click()
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  await expect.poll(clipboard).toContain(probe + '/markdown.png')
  expect(await clipboard()).not.toMatch(/onerror=|href="javascript:/i)
  await page.getByRole('button', { name: 'Copy Markdown' }).click()
  await expect.poll(clipboard).toBe(source)
  // Leave the fully rendered and copied content installed long enough for
  // deferred resource loading to be observed by the interceptor.
  await page.waitForTimeout(500)
  expect(attempts).toEqual([])
  expect(await page.evaluate(() => document.body.dataset.mdProbe)).toBeUndefined()
  await preview.getByRole('link', { name: 'Intentional link' }).click()
  await expect(page.getByRole('heading', { name: 'Intentional navigation' })).toBeVisible()
  expect(attempts).toEqual([probe + '/intentional-link'])
})

test('clear removes both preview and HTML export', async ({ page }) => {
  await page.goto('/tools/markdown-previewer')
  const preview = page.getByLabel('Rendered Markdown preview')
  await expect(preview.getByRole('heading', { name: 'Hello, Markdown!' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(page.getByLabel('Markdown', { exact: true })).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Copy HTML' })).toBeDisabled()
  await expect(page.getByText('Your preview will appear here.')).toBeVisible()
})
