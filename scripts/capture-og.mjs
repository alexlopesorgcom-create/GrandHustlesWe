#!/usr/bin/env node
/**
 * The link preview (Open Graph) picture: the hero's title and the mark under its lamps, 1200 × 630.
 * It is a photograph of the site itself, so it changes when the hero changes: run this again then.
 *
 *   npm run build && npm run start      (in another terminal)
 *   node scripts/capture-og.mjs [--base http://localhost:3000]
 *
 * Writes apps/web/public/og/shinovare.jpg. Reduced motion, so the dust is the same still frame
 * every time. Uses the project's Playwright and Chromium; installs nothing.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg('base', 'http://localhost:3000');
const out = join(root, 'apps/web/public/og/shinovare.jpg');

// The hero, recomposed for a 1200 × 630 card: only the title and the mark, side by side.
const CARD_CSS = `
  .site-nav, .shv-skip-link, .site-hero__scroll, .site-hero__copy > :not(.site-hero__title) { display: none !important; }
  .site-hero { min-height: 630px !important; height: 630px; padding: 0 !important; }
  .site-hero__grid { grid-template-columns: 1.1fr 1fr !important; height: 630px; align-items: center; padding-inline: 72px !important; }
  .site-hero__title { font-size: 156px !important; }
  .site-hero__mark { --slot-w: 390px !important; margin-bottom: 0 !important; }
`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.goto(`${base}/en?intro=0`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: CARD_CSS });
  await page.evaluate(() => document.fonts.ready);
  // The lamps are drawn after a resize: give the light time to settle in the new layout.
  await page.waitForTimeout(2500);
  await mkdir(dirname(out), { recursive: true });
  await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
}
