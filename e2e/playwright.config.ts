import { defineConfig, devices } from '@playwright/test'
import { BACKEND_URL, WEB_PORT, WEB_URL } from './support/env.ts'

/**
 * End-to-end stories through the real app: backend jar, Vite dev server, the fake Google of docker-compose.
 * Start docker-compose first (postgres, redis, rustfs, mock-oidc), set DATABASE_PASSWORD and the STORAGE_* keys; see README.
 * Chrome: the installed Google Chrome when E2E_CHROME=1, otherwise Playwright's Chromium (`npx playwright install chromium`).
 */
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    ...(process.env.E2E_CHROME === '1' ? { channel: 'chrome' } : {}),
  },
  webServer: [
    {
      command: 'node support/start-backend.ts',
      url: `${BACKEND_URL}/actuator/health`,
      timeout: 300_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `npm --prefix ../frontend run dev -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: WEB_URL,
      // --bypass-lock: E2E runs its own Vite next to a developer's dev server on another port.
      env: { API_PROXY_TARGET: BACKEND_URL },
      timeout: 60_000,
      reuseExistingServer: false,
    },
  ],
})
