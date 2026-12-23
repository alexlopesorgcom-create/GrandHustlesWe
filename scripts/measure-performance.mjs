#!/usr/bin/env node
/**
 * Lab performance measurement against a running production server (`npm run build && npm start`).
 *
 *   node scripts/measure-performance.mjs [baseURL] [--runs=3] [--out=evidence/performance]
 *
 * Measures, per page and profile, the median of N runs of:
 *   - LCP: last largest-contentful-paint entry before the first interaction.
 *   - CLS: largest session window of layout shifts without recent input (web-vitals definition).
 *   - INP (lab): worst interaction latency of a scripted set of real interactions on the page
 *     (Event Timing API, grouped by interactionId). Field INP comes from real users; this is a
 *     lab approximation for the scripted interactions only.
 *   - TBT: sum of (long task − 50 ms) between navigation and LCP + 5 s.
 *   - Frames: rAF frame times while scrolling the page for 3 s (median FPS, p95 frame time): from
 *     the top over 4000 px, or, for a page with `scrollFrom`, over `scrollSpan` px from that element
 *     once its 3D has drawn (data-ready), so a scene further down is measured while it plays.
 *
 * Profiles:
 *   desktop  1440×900, no throttling.
 *   mobile   Pixel 7 emulation, 4× CPU slowdown, 150 ms RTT / 1.6 Mbps down / 750 kbps up
 *            (similar to the Lighthouse mobile preset).
 *
 * These are lab numbers from one machine with a software-rendered GPU in headless Chromium.
 * They are evidence for this build on this machine, not a statement about real users.
 * On a software-rendered GPU the home page skips its 3D scene by design (see decideTier);
 * "Inicio · 3D forzado" measures that scene anyway, as a worst case.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from '@playwright/test';

const args = process.argv.slice(2);
const baseURL = (args.find((a) => !a.startsWith('--')) ?? 'http://localhost:3000').replace(/\/$/, '');
const runs = Number(args.find((a) => a.startsWith('--runs='))?.split('=')[1] ?? 3);
const outDir = args.find((a) => a.startsWith('--out='))?.split('=')[1] ?? 'evidence/performance';

/**
 * Brote: add a botanical and change the base. From the keyboard: on a phone the stage stays pinned
 * over the top of the page, so a pointer could land on it instead of the control.
 */
async function brote(page) {
  for (const [role, name] of [['button', 'Pepino'], ['radio', 'Yerba mate']]) {
    await page.getByRole(role, { name }).focus();
    await page.keyboard.press('Space');
  }
}

/** Scripted interactions per page; each returns after the UI has responded. */
const PAGES = [
  {
    // The root sends visitors to the English home: that is the page they land on.
    path: '/en?intro=0',
    name: 'Inicio',
    interact: async (page) => {
      await page.locator('#divisions').scrollIntoViewIfNeeded();
      const tabs = page.getByRole('tab');
      for (const i of [1, 2, 3]) await tabs.nth(i).click();
    },
  },
  {
    // Worst case: the 3D scene forced on (quality=high) on a software-rendered GPU.
    path: '/en?intro=0&quality=high',
    name: 'Inicio · 3D forzado',
    interact: async (page) => {
      await page.locator('#divisions').scrollIntoViewIfNeeded();
      const tabs = page.getByRole('tab');
      for (const i of [1, 2, 3]) await tabs.nth(i).click();
    },
  },
  {
    // The division theatre, crossed with its 3D on (software GPU: a worst case).
    path: '/en?intro=0&quality=high',
    name: 'Teatro · 3D forzado',
    scrollFrom: '.site-theatre',
    scrollSpan: 5000,
    interact: async () => {},
  },
  {
    // One order, from the table to the panel: the continuous shot, crossed with its 3D on.
    path: '/en?intro=0&quality=high',
    name: 'Pedido · 3D forzado',
    scrollFrom: '.site-flow',
    scrollSpan: 5000,
    interact: async () => {},
  },
  {
    path: '/lab/flora',
    name: 'Atelier Flora',
    interact: async (page) => {
      const add = page.locator('#flora-flowers button[aria-label^="Añadir una "]:not([disabled])');
      for (let i = 0; i < 3; i++) await add.first().click();
      await page.getByRole('tab').nth(1).click();
    },
  },
  {
    path: '/signature',
    name: 'SIGNATURE',
    interact: async (page) => {
      await page.locator('#components').scrollIntoViewIfNeeded();
      await page.getByRole('switch').first().click();
      await page.getByRole('button', { name: /^Mostrar/ }).first().click();
    },
  },
  { path: '/lab', name: 'Experience Lab', interact: async () => {} },
  { path: '/lab/beverage', name: 'Lab · Brote', interact: brote },
  // Worst case: the 3D drink forced on (quality=high) on a software-rendered GPU.
  { path: '/lab/beverage?quality=high', name: 'Brote · 3D forzado', interact: brote },
  { path: '/control/login', name: 'Control · acceso', interact: async (page) => { await page.getByLabel('Correo').click(); } },
];

const PROFILES = {
  desktop: { context: { viewport: { width: 1440, height: 900 } }, cpu: 1, network: null },
  mobile: {
    context: { ...devices['Pixel 7'] },
    cpu: 4,
    network: { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  },
};

/** Installed before any page script: collects LCP, layout shifts, long tasks and event timings. */
function collector() {
  const w = /** @type {any} */ (window);
  w.__perf = { lcp: 0, lcpEl: '', shifts: [], longTasks: [], events: [], firstInput: Infinity };
  const P = w.__perf;
  const obs = (type, cb, extra = {}) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(cb)).observe({ type, buffered: true, ...extra });
    } catch {}
  };
  obs('largest-contentful-paint', (e) => {
    if (e.startTime > P.firstInput) return;
    P.lcp = e.startTime;
    const el = e.element;
    P.lcpEl = el ? `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}` : '';
  });
  obs('layout-shift', (e) => {
    if (!e.hadRecentInput) P.shifts.push({ t: e.startTime, v: e.value });
  });
  obs('longtask', (e) => P.longTasks.push({ t: e.startTime, d: e.duration }));
  obs('event', (e) => {
    if (e.interactionId) P.events.push({ id: e.interactionId, d: e.duration, name: e.name });
  }, { durationThreshold: 16 });
  obs('first-input', (e) => {
    P.firstInput = Math.min(P.firstInput, e.startTime);
  });
}

function clsFrom(shifts) {
  // Session windows: gap < 1 s, window length ≤ 5 s; CLS is the largest window.
  let best = 0, cur = 0, start = -Infinity, last = -Infinity;
  for (const s of shifts.sort((a, b) => a.t - b.t)) {
    if (s.t - last < 1000 && s.t - start < 5000) cur += s.v;
    else { cur = s.v; start = s.t; }
    last = s.t;
    best = Math.max(best, cur);
  }
  return best;
}

const median = (xs) => {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

async function measureOnce(browser, profile, spec) {
  const p = PROFILES[profile];
  const context = await browser.newContext({ ...p.context, reducedMotion: 'no-preference' });
  await context.addInitScript(collector);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (p.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu });
  if (p.network) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', p.network);
  }
  const res = await page.goto(baseURL + spec.path, { waitUntil: 'load', timeout: 120_000 });
  if (!res || res.status() >= 400) throw new Error(`${spec.path} → HTTP ${res?.status()}`);
  await page.waitForTimeout(3000); // let LCP settle and late shifts land

  // Frames while scrolling (before interactions, so the page is in its loaded state).
  let from = 0;
  if (spec.scrollFrom) {
    from = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) throw new Error(`${sel} not found`);
      const top = el.getBoundingClientRect().top + scrollY;
      window.scrollTo(0, top);
      return top;
    }, spec.scrollFrom);
    // Its 3D loads as it comes near; the frames are counted once it draws.
    await page.waitForSelector(`${spec.scrollFrom}[data-ready]`, { timeout: 60_000 }).catch(() => null);
    await page.waitForTimeout(1500);
  }
  const frames = await page.evaluate(
    async ([from, span]) => {
      const times = [];
      let prev = performance.now();
      const end = prev + 3000;
      const H = document.documentElement.scrollHeight - innerHeight;
      await new Promise((resolve) => {
        const tick = (t) => {
          times.push(t - prev);
          prev = t;
          window.scrollTo(0, Math.min(H, from + ((t - (end - 3000)) / 3000) * Math.min(H - from, span)));
          if (t < end) requestAnimationFrame(tick);
          else resolve(null);
        };
        requestAnimationFrame(tick);
      });
      window.scrollTo(0, 0);
      return times.slice(1);
    },
    [from, spec.scrollSpan ?? 4000],
  );
  await page.waitForTimeout(300);

  await spec.interact(page);
  await page.waitForTimeout(800);

  const raw = await page.evaluate(() => (window).__perf);
  const byInteraction = new Map();
  for (const e of raw.events) byInteraction.set(e.id, Math.max(byInteraction.get(e.id) ?? 0, e.d));
  const interactions = [...byInteraction.values()];
  const tbtEnd = raw.lcp + 5000;
  const tbt = raw.longTasks.filter((t) => t.t < tbtEnd).reduce((s, t) => s + Math.max(0, t.d - 50), 0);
  const sorted = [...frames].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? null;
  const medFrame = median(frames);
  await context.close();
  return {
    lcpMs: raw.lcp || null,
    lcpElement: raw.lcpEl,
    cls: clsFrom(raw.shifts),
    inpMs: interactions.length ? Math.max(...interactions) : null,
    interactions: interactions.length,
    tbtMs: tbt,
    fpsMedian: medFrame ? 1000 / medFrame : null,
    frameP95Ms: p95,
  };
}

const round = (x, d = 0) => (x === null || x === undefined ? null : Number(x.toFixed(d)));

(async () => {
  const browser = await chromium.launch();
  const version = browser.version();
  const results = [];
  for (const profile of Object.keys(PROFILES)) {
    for (const spec of PAGES) {
      const samples = [];
      for (let i = 0; i < runs; i++) samples.push(await measureOnce(browser, profile, spec));
      const row = {
        profile,
        page: spec.name,
        path: spec.path,
        runs,
        lcpMs: round(median(samples.map((s) => s.lcpMs))),
        lcpElement: samples.at(-1).lcpElement,
        cls: round(median(samples.map((s) => s.cls)), 3),
        inpMs: round(median(samples.map((s) => s.inpMs))),
        interactions: samples.at(-1).interactions,
        tbtMs: round(median(samples.map((s) => s.tbtMs))),
        fpsMedian: round(median(samples.map((s) => s.fpsMedian)), 1),
        frameP95Ms: round(median(samples.map((s) => s.frameP95Ms)), 1),
      };
      results.push(row);
      console.log(`${profile.padEnd(8)} ${spec.name.padEnd(18)} LCP ${String(row.lcpMs).padStart(5)} ms  CLS ${String(row.cls).padStart(5)}  INP(lab) ${String(row.inpMs ?? '—').padStart(4)} ms  TBT ${String(row.tbtMs).padStart(4)} ms  FPS ${row.fpsMedian}  p95 ${row.frameP95Ms} ms  [LCP: ${row.lcpElement}]`);
    }
  }
  await browser.close();

  const report = {
    measuredAt: new Date().toISOString(),
    baseURL,
    browser: `Chromium ${version} (headless, software GPU)`,
    node: process.version,
    runsPerPage: runs,
    profiles: {
      desktop: '1440×900, sin limitación de CPU ni de red',
      mobile: 'Pixel 7 emulado, CPU 4× más lenta, red 150 ms RTT · 1,6 Mbps bajada · 750 kbps subida',
    },
    targets: { lcpMs: 2500, inpMs: 200, cls: 0.1, fps: 60 },
    note: 'Mediciones de laboratorio en una sola máquina. No son datos de campo de usuarios reales.',
    results,
  };
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `performance-${report.measuredAt.slice(0, 10)}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  console.log(`\nInforme: ${file}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
