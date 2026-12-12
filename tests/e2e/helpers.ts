import { expect, type Page } from '@playwright/test';

export const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-shinovare-2026';
export const ACCOUNTS = {
  owner: 'propietaria@flora.demo.test',
  staff: 'personal@flora.demo.test',
  platform: 'equipo@shinovare.demo.test',
} as const;
export type AccountKey = keyof typeof ACCOUNTS;
export const authFile = (k: AccountKey) => `tests/e2e/.auth/${k}.json`;

/**
 * Collects uncaught page errors and console errors. Expected network refusals that a test
 * provokes on purpose (403/401/409 responses) are logged by Chromium as console errors, so a
 * test can pass patterns to ignore.
 */
export function watchErrors(page: Page, ignore: RegExp[] = []) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (ignore.some((r) => r.test(text))) return;
    errors.push(`console: ${text}`);
  });
  return {
    errors,
    expectNone: () => expect(errors, errors.join('\n')).toEqual([]),
  };
}

/** Same-origin JSON call from inside the page, carrying the CSRF header like the real client. */
export async function apiFromPage(page: Page, url: string, init: { method?: string; body?: unknown; csrf?: boolean } = {}) {
  return page.evaluate(
    async ({ url, init }) => {
      const m = document.cookie.match(/(?:^|;\s*)shv_csrf=([^;]+)/);
      const headers: Record<string, string> = { accept: 'application/json' };
      if (init.body !== undefined) headers['content-type'] = 'application/json';
      if (init.csrf !== false && m) headers['x-csrf-token'] = decodeURIComponent(m[1]!);
      const res = await fetch(url, { method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'), headers, body: init.body !== undefined ? JSON.stringify(init.body) : undefined });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    { url, init },
  );
}

/** A small JPEG "photo" drawn on a canvas inside the page (valid magic bytes, real decoder). */
export async function makePhoto(page: Page, hue = 340): Promise<Buffer> {
  const dataUrl = await page.evaluate((hue) => {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 480;
    const g = c.getContext('2d')!;
    const bg = g.createRadialGradient(240, 220, 20, 240, 240, 320);
    bg.addColorStop(0, `hsl(${hue} 60% 78%)`);
    bg.addColorStop(1, `hsl(${hue} 35% 22%)`);
    g.fillStyle = bg;
    g.fillRect(0, 0, 480, 480);
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.fillStyle = `hsla(${hue + i * 2} 70% ${62 + (i % 3) * 6}% / 0.55)`;
      g.ellipse(240, 230, 150 - i * 9, 90 - i * 5, (i * Math.PI) / 7, 0, Math.PI * 2);
      g.fill();
    }
    return c.toDataURL('image/jpeg', 0.85);
  }, hue);
  return Buffer.from(dataUrl.split(',')[1]!, 'base64');
}
