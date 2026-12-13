import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end suite. Runs against E2E_BASE_URL when set (e.g. a preview deployment), otherwise
 * against a local production server (`npm run build` first). One worker: the demo database is a
 * single shared in-memory instance and several tests change it.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

/**
 * Against a protected Vercel preview, pass a Protection Bypass for Automation secret. The secret
 * comes from the environment only; it is never written to the repository.
 *
 * The Vercel Toolbar must be off in the project settings (enablePreviewFeedback: false). It loads
 * a script from vercel.live, which the CSP blocks: every page then logs a console error, in the
 * suite and in visitors' browsers alike, and the suite fails. The x-vercel-skip-toolbar request
 * header did not stop the injection (2026-12-13), so the suite does not rely on it.
 */
const extraHTTPHeaders: Record<string, string> = {};
if (process.env.E2E_VERCEL_BYPASS) {
  extraHTTPHeaders['x-vercel-protection-bypass'] = process.env.E2E_VERCEL_BYPASS;
  extraHTTPHeaders['x-vercel-set-bypass-cookie'] = 'true';
}

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 12_000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: {
    baseURL,
    locale: 'es-US',
    timezoneId: 'America/Chicago',
    trace: 'off',
    screenshot: 'only-on-failure',
    extraHTTPHeaders,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop',
      dependencies: ['setup'],
      testIgnore: [/auth\.setup\.ts/, /mobile\.spec\.ts/],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      dependencies: ['setup'],
      testMatch: /mobile\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run start', url: `${baseURL}/api/health`, reuseExistingServer: true, timeout: 120_000 },
});
