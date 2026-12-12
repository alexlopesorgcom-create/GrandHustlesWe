import fs from 'node:fs';
import { expect, test as setup } from '@playwright/test';
import { ACCOUNTS, authFile, DEMO_PASSWORD, type AccountKey } from './helpers';

/**
 * Logs each demo account in once through the real login form and stores the session cookies.
 * A still-valid stored session is reused, so repeated runs stay under the login rate limit.
 */
for (const key of Object.keys(ACCOUNTS) as AccountKey[]) {
  setup(`sesión: ${key}`, async ({ browser }) => {
    const file = authFile(key);
    if (fs.existsSync(file)) {
      const ctx = await browser.newContext({ storageState: file });
      const page = await ctx.newPage();
      await page.goto('/control');
      const valid = !page.url().includes('/control/login');
      await ctx.close();
      if (valid) return;
    }
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto('/control/login');
    await page.getByLabel('Correo').fill(ACCOUNTS[key]);
    await page.getByLabel('Contraseña').fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL((u) => u.pathname === '/control');
    await expect(page.getByRole('main')).toBeVisible();
    fs.mkdirSync('tests/e2e/.auth', { recursive: true });
    await ctx.storageState({ path: file });
    await ctx.close();
  });
}
