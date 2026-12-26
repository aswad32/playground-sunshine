import { defineConfig, devices } from '@playwright/test'

const staticBuild = process.env.PLAYWRIGHT_STATIC === '1'
const baseURL = staticBuild ? 'http://127.0.0.1:3100' : 'http://localhost:3000'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: staticBuild
      ? 'python3 -m http.server 3100 --bind 127.0.0.1 --directory .output/public'
      : 'pnpm dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI && !staticBuild,
    timeout: 120_000,
  },
})
