import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end suite. Runs against E2E_BASE_URL when set (e.g. a preview deployment), otherwise
 * against a local production server (`npm run build` first). One worker: the demo database is a
 * single shared in-memory instance and several tests change it.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

/**
 * Against a Vercel preview: keep the Vercel toolbar (a script from another origin) out of the
 * measured pages, and pass a Protection Bypass for Automation secret when the preview is
 * protected. The secret comes from the environment only; it is never written to the repository.
 */
const extraHTTPHeaders: Record<string, string> = {};
if (process.env.E2E_BASE_URL) extraHTTPHeaders['x-vercel-skip-toolbar'] = '1';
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
