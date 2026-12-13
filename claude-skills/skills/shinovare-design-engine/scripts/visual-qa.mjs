#!/usr/bin/env node
/**
 * visual-qa.mjs - screenshots and automated checks of web pages (shinovare-design-engine skill).
 *
 *   node visual-qa.mjs --url http://localhost:3000 --paths / /about
 *        [--out dir] [--viewports desktop,mobile] [--dsf 1] [--no-reduced] [--wait 600]
 *        [--timeout 45000] [--max-shot-height 12000] [--webgl]
 *
 * Uses the Playwright already installed in the project being checked (then next to this script,
 * then NODE_PATH). It never installs anything and only visits the URLs it is given. Writes
 * report.json, report.md and screenshots, and exits with 1 when a blocking finding is reported
 * (2 for usage or setup problems).
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const HELP = `Usage: node visual-qa.mjs --url <http(s) base URL> [--paths / /page ...] [--out dir]
  [--viewports desktop,mobile] [--dsf 1] [--no-reduced] [--wait 600] [--timeout 45000] [--max-shot-height 12000]
  [--webgl]  software WebGL (SwiftShader) for headless runs; only for your own pages, FPS is not representative`;

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};

function parseArgs(argv) {
  const args = { paths: [], viewports: ['desktop', 'mobile'], dsf: 1, reduced: true, wait: 600, timeout: 45000, maxShotHeight: 12000, webgl: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === '--url') args.url = value();
    else if (a === '--paths') while (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) args.paths.push(argv[++i]);
    else if (a === '--out') args.out = value();
    else if (a === '--viewports') args.viewports = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--dsf') args.dsf = Number(value());
    else if (a === '--no-reduced') args.reduced = false;
    else if (a === '--webgl') args.webgl = true;
    else if (a === '--wait') args.wait = Number(value());
    else if (a === '--timeout') args.timeout = Number(value());
    else if (a === '--max-shot-height') args.maxShotHeight = Number(value());
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error(`Unknown option ${a}`);
  }
  if (!args.paths.length) args.paths = ['/'];
  for (const v of args.viewports) if (!VIEWPORTS[v]) throw new Error(`Unknown viewport ${v} (use desktop, mobile)`);
  return args;
}

/** Finds Playwright without installing it: the project first, then this script's folder and NODE_PATH. */
function loadPlaywright() {
  for (const base of [join(process.cwd(), 'package.json'), import.meta.url]) {
    const req = createRequire(base);
    for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
      try {
        const pw = req(name);
        if (pw.chromium) return { pw, req, name };
      } catch { /* try the next one */ }
    }
  }
  return null;
}

async function launch(chromium, webgl) {
  // Headless Chromium has no GPU; these flags give it software WebGL so canvas scenes can be checked.
  const options = webgl ? { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] } : {};
  try {
    return await chromium.launch(options);
  } catch (error) {
    // A project can pin a Playwright version whose browser is not downloaded; reuse an installed
    // Chromium if one is known. Nothing is downloaded here.
    const fallback = process.env.QA_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
    if (existsSync(fallback)) return chromium.launch({ ...options, executablePath: fallback });
    throw error;
  }
}

/** Installed in every page before its scripts run. */
function instrument() {
  window.__qa = { lcp: null, cls: 0, raf: 0 };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const el = e.element;
        window.__qa.lcp = { time: Math.round(e.startTime), element: el ? `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('alt') || '').trim().slice(0, 40)}"` : 'unknown' };
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__qa.cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  } catch { /* metric not supported */ }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { window.__qa.raf++; cb(t); });
}

/** Runs in the page after it has been scrolled through. Returns raw facts; severity is decided outside. */
function inspect(isMobile) {
  const describe = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls}${text ? ` "${text}"` : ''}`;
  };
  const shown = (el) => {
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const hiddenFromAT = (el) => !!el.closest('[aria-hidden="true"], [hidden], [inert]');
  const out = { lang: document.documentElement.getAttribute('lang') || '', title: document.title.trim(), facts: {} };
  const f = out.facts;

  // Images.
  f.brokenImages = [];
  f.imagesWithoutAlt = [];
  for (const img of document.images) {
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) f.brokenImages.push(img.currentSrc.slice(0, 120));
    if (!img.hasAttribute('alt') && !hiddenFromAT(img) && !['presentation', 'none'].includes(img.getAttribute('role'))) f.imagesWithoutAlt.push(describe(img) + ` ${img.currentSrc.slice(0, 80)}`);
  }

  // Accessible names (an approximation; axe-core is the reference when installed).
  const nameOf = (el) => {
    const byIds = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent || '').join(' ').trim();
    if (byIds) return byIds;
    const label = el.getAttribute('aria-label');
    if (label && label.trim()) return label.trim();
    if (el.labels && el.labels.length) {
      const text = [...el.labels].map((l) => l.textContent).join(' ').trim();
      if (text) return text;
    }
    if (['submit', 'button', 'reset'].includes(el.type) && el.value) return el.value;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) return (el.getAttribute('title') || el.getAttribute('placeholder') || '').trim();
    const text = [...el.childNodes].map((n) => {
      if (n.nodeType === 3) return n.textContent;
      if (n.nodeType !== 1 || n.getAttribute('aria-hidden') === 'true') return '';
      if (n.tagName === 'IMG') return n.getAttribute('alt') || '';
      if (n.tagName.toLowerCase() === 'svg') return n.querySelector('title')?.textContent || n.getAttribute('aria-label') || '';
      return n.innerText ?? n.textContent;
    }).join(' ').trim();
    if (text) return text;
    return (el.getAttribute('title') || el.getAttribute('placeholder') || '').trim();
  };
  const controls = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="slider"], [role="combobox"]';
  f.unnamed = [];
  for (const el of document.querySelectorAll(controls)) {
    if (!shown(el) || hiddenFromAT(el)) continue;
    if (!nameOf(el)) f.unnamed.push(describe(el));
  }

  // Headings.
  const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')]
    .filter((h) => !h.closest('[hidden]') && getComputedStyle(h).display !== 'none');
  f.h1Count = headings.filter((h) => h.tagName === 'H1' || h.getAttribute('aria-level') === '1').length;
  f.skippedLevels = [];
  let previous = 0;
  for (const h of headings) {
    const level = h.tagName.startsWith('H') && h.tagName.length === 2 ? Number(h.tagName[1]) : Number(h.getAttribute('aria-level') || 2);
    if (previous && level > previous + 1) f.skippedLevels.push(`h${previous} -> h${level} at ${describe(h)}`);
    previous = level;
  }

  // Horizontal overflow and its widest causes (ignoring content inside clipping or scrolling boxes).
  f.overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
  f.overflowers = [];
  if (f.overflowPx > 1) {
    const clipsX = (el) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const rtl = getComputedStyle(document.documentElement).direction === 'rtl';
    const found = [];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).position === 'fixed') continue;
      const over = rtl ? -r.left : r.right - window.innerWidth; // only the scrollable side counts
      if (over > 1 && !clipsX(el)) found.push([over, describe(el)]);
    }
    f.overflowers = found.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([o, d]) => `${d} (+${Math.round(o)} px)`);
  }

  // Small targets (mobile), after WCAG 2.2 SC 2.5.8: a target passes at 24x24 CSS px, or when a 24 px circle
  // centred on it touches no other target and no other undersized target's circle. Clicking a <label> activates
  // its control, so labels count as part of the target. Text links inside a sentence are exempt. Not checked:
  // the "equivalent control" and "size set by the browser" exceptions.
  f.smallTargets = [];
  if (isMobile) {
    const inSentence = (el) => {
      if (el.tagName !== 'A' || getComputedStyle(el).display !== 'inline' || !(el.textContent || '').trim()) return false;
      let prose = 0; // text around the link that is not part of another control
      const walk = document.createTreeWalker(el.parentElement || document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest(controls)) prose += n.textContent.trim().length;
      return prose > 10;
    };
    const visibleBox = (el) => { const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 ? r : null; };
    const targets = [];
    for (const el of document.querySelectorAll(controls)) {
      if (!shown(el) || hiddenFromAT(el) || el.disabled || inSentence(el)) continue;
      const labels = [...(el.labels || [])].filter(shown).map(visibleBox).filter(Boolean);
      const own = visibleBox(el) || labels.sort((a, b) => b.width * b.height - a.width * a.height)[0]; // visually hidden input: its label is what gets tapped
      if (!own) continue;
      const boxes = [own, ...labels];
      targets.push({ el, own, boxes, small: !boxes.some((b) => b.width >= 24 && b.height >= 24) });
    }
    const centre = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    const reaches = ([x, y], r) => Math.hypot(x - Math.max(r.left, Math.min(x, r.right)), y - Math.max(r.top, Math.min(y, r.bottom))) < 12;
    for (const t of targets) {
      if (!t.small) continue;
      const c = centre(t.own);
      const near = targets.find((o) => o !== t && (o.boxes.some((b) => reaches(c, b))
        || (o.small && Math.hypot(c[0] - centre(o.own)[0], c[1] - centre(o.own)[1]) < 24)));
      if (near) f.smallTargets.push(`${describe(t.el)} ${Math.round(t.own.width)}x${Math.round(t.own.height)}, within 12 px of ${describe(near.el)}`);
    }
  }

  // Labels cut off by their own box.
  f.clippedLabels = [];
  for (const el of document.querySelectorAll('button, a[href], [role="tab"], [role="button"]')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    if (!/(hidden|clip)/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis') continue;
    if (el.scrollWidth > el.clientWidth + 1) f.clippedLabels.push(describe(el));
  }

  // Text that is laid out but still invisible after the page was scrolled (a reveal that never ran).
  f.invisibleText = [];
  const effectiveOpacity = (el) => {
    let o = 1;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  };
  let scanned = 0;
  for (const el of document.body.querySelectorAll('h1, h2, h3, h4, p, li, a, button, figcaption, blockquote, dd, td')) {
    if (++scanned > 4000) break;
    if (hiddenFromAT(el) || !(el.textContent || '').trim()) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue; // visually-hidden text is intentional
    if (r.right < 0 || r.left > window.innerWidth) continue; // off-canvas panels
    if (getComputedStyle(el).visibility === 'hidden') continue; // closed menus and the like
    if (effectiveOpacity(el) < 0.05) f.invisibleText.push(describe(el));
  }
  return out;
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.round(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 900));
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
  });
}

async function focusCheck(page, max = 12) {
  const missing = [];
  let reached = 0;
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
      const ring = cs.boxShadow && cs.boxShadow !== 'none';
      const text = (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      return { visible: outline || ring, label: `${el.tagName.toLowerCase()}${text ? ` "${text}"` : ''}` };
    });
    if (!info) continue;
    reached++;
    if (!info.visible) missing.push(info.label);
  }
  return { reached, missing: [...new Set(missing)] };
}

async function screenshot(page, file, maxHeight) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const width = page.viewportSize().width;
  if (height <= maxHeight) await page.screenshot({ path: file, fullPage: true });
  else await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width, height: maxHeight } });
  return height > maxHeight ? height : null; // page height when the shot was cut
}

const slug = (p) => (p.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home').slice(0, 60);

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`${error.message}\n${HELP}`);
    return 2;
  }
  if (args.help || !args.url) {
    console.log(HELP);
    return args.help ? 0 : 2;
  }
  let base;
  try {
    base = new URL(args.url);
    if (!/^https?:$/.test(base.protocol)) throw new Error('only http and https URLs');
  } catch (error) {
    console.error(`Invalid --url: ${error.message}`);
    return 2;
  }
  const loaded = loadPlaywright();
  if (!loaded) {
    console.error('Playwright was not found in this project, next to this script or on NODE_PATH. This script does not install it: adding it is a new dependency that needs the owner\'s approval.');
    return 2;
  }
  let AxeBuilder = null;
  try {
    const axe = loaded.req('@axe-core/playwright');
    AxeBuilder = axe.default ?? axe.AxeBuilder ?? null;
  } catch { /* optional */ }

  const out = resolve(args.out ?? mkdtempSync(join(tmpdir(), 'visual-qa-')));
  mkdirSync(out, { recursive: true });
  const browser = await launch(loaded.pw.chromium, args.webgl);
  const findings = [];
  const pages = [];
  const add = (severity, page, viewport, check, detail) => findings.push({ severity, page, viewport, check, detail });

  try {
    for (const path of args.paths) {
      const url = new URL(path, base).href;
      for (const vp of args.viewports) {
        const context = await browser.newContext({ ...VIEWPORTS[vp], deviceScaleFactor: args.dsf, reducedMotion: 'no-preference' });
        await context.addInitScript(instrument);
        const page = await context.newPage();
        const consoleErrors = [];
        const pageErrors = [];
        const failed = [];
        // "Failed to load resource" repeats what the network listeners report with the URL.
        page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) consoleErrors.push(m.text().slice(0, 200)); });
        page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 200)));
        page.on('requestfailed', (r) => failed.push({ url: r.url(), why: r.failure()?.errorText ?? 'failed' }));
        page.on('response', (r) => { if (r.status() >= 400 && r.url() !== url) failed.push({ url: r.url(), why: `HTTP ${r.status()}` }); });
        const record = { path, viewport: vp, url };
        try {
          const response = await page.goto(url, { waitUntil: 'load', timeout: args.timeout });
          record.status = response?.status() ?? null;
          if (!response || response.status() >= 400) add('blocking', path, vp, 'page status', `HTTP ${record.status}`);
          await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
          await page.evaluate(() => document.fonts?.ready).catch(() => {});
          await page.waitForTimeout(args.wait);
          // LCP is a load metric: read it before scrolling. Scripted scrolling is not user input, so
          // Chromium keeps reporting candidates that come back into view, which real visits would not.
          const lcp = await page.evaluate(() => window.__qa.lcp);
          await scrollThrough(page);
          const facts = await page.evaluate(inspect, vp === 'mobile');
          const metrics = { lcp, cls: await page.evaluate(() => +window.__qa.cls.toFixed(4)) };
          Object.assign(record, { lang: facts.lang, title: facts.title, metrics });
          const f = facts.facts;
          if (!facts.lang) add('blocking', path, vp, 'html lang', 'missing');
          if (!facts.title) add('blocking', path, vp, 'title', 'empty');
          for (const src of f.brokenImages) add('blocking', path, vp, 'broken image', src);
          for (const d of f.imagesWithoutAlt) add('blocking', path, vp, 'image without alt', d);
          for (const d of f.unnamed) add('blocking', path, vp, 'no accessible name', d);
          if (f.overflowPx > 1) add('blocking', path, vp, 'horizontal overflow', `${f.overflowPx} px: ${f.overflowers.join('; ') || 'cause not found'}`);
          if (f.h1Count !== 1) add('warning', path, vp, 'h1 count', String(f.h1Count));
          for (const d of f.skippedLevels) add('warning', path, vp, 'skipped heading level', d);
          for (const d of f.smallTargets.slice(0, 15)) add('warning', path, vp, 'small target too close to another', d);
          for (const d of f.clippedLabels) add('warning', path, vp, 'label cut off', d);
          for (const d of f.invisibleText.slice(0, 15)) add('warning', path, vp, 'text invisible after scrolling', d);
          if (metrics.cls > 0.1) add('blocking', path, vp, 'layout shift (lab)', `CLS ${metrics.cls}`);
          if (metrics.lcp && metrics.lcp.time > 2500) add('warning', path, vp, 'LCP (lab)', `${metrics.lcp.time} ms, ${metrics.lcp.element}`);
          const focus = await focusCheck(page);
          record.focus = focus;
          if (!focus.reached) add('warning', path, vp, 'keyboard focus', 'Tab reached no element');
          for (const d of focus.missing) add('warning', path, vp, 'no visible focus style (heuristic)', d);
          if (AxeBuilder) {
            try {
              const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
              record.axe = violations.length;
              for (const v of violations) {
                add(['serious', 'critical'].includes(v.impact) ? 'blocking' : 'warning', path, vp, `axe: ${v.id} (${v.impact})`,
                  `${v.help}; ${v.nodes.length} element(s): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}${v.nodes.length > 3 ? ' ...' : ''}`);
              }
            } catch (error) {
              record.axe = `not run: ${error.message.slice(0, 120)}`;
            }
          } else record.axe = 'not installed';
          await page.keyboard.press('Escape').catch(() => {});
          await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo({ top: 0, behavior: 'instant' }); });
          await page.waitForTimeout(200);
          record.screenshot = join(out, `${slug(path)}-${vp}.png`);
          const cutAt = await screenshot(page, record.screenshot, args.maxShotHeight);
          if (cutAt) record.screenshotNote = `first ${args.maxShotHeight} of ${cutAt} px`;
        } catch (error) {
          add('blocking', path, vp, 'navigation', error.message.split('\n')[0].slice(0, 200));
        }
        for (const e of pageErrors) add('blocking', path, vp, 'page error', e);
        for (const e of consoleErrors) add('blocking', path, vp, 'console error', e);
        for (const r of failed) {
          const sameOrigin = new URL(r.url).origin === base.origin;
          const aborted = r.why.includes('ERR_ABORTED'); // cancelled by the page (prefetch, media), not broken
          add(sameOrigin && !aborted ? 'blocking' : 'warning', path, vp, sameOrigin ? 'failed request' : 'failed third-party request', `${r.why} ${r.url.slice(0, 160)}`);
        }
        pages.push(record);
        await context.close();
      }

      // Reduced motion: the page must settle and stop.
      if (args.reduced) {
        const vp = args.viewports[0];
        const context = await browser.newContext({ ...VIEWPORTS[vp], deviceScaleFactor: args.dsf, reducedMotion: 'reduce' });
        await context.addInitScript(instrument);
        const page = await context.newPage();
        const record = { path, viewport: `${vp}, reduced motion`, url };
        try {
          await page.goto(url, { waitUntil: 'load', timeout: args.timeout });
          await page.waitForTimeout(3000);
          const motion = await page.evaluate(async () => {
            const running = document.getAnimations().filter((a) => a.playState === 'running');
            const name = (a) => a.animationName || a.transitionProperty || a.id || 'script animation';
            const start = window.__qa.raf;
            await new Promise((r) => setTimeout(r, 1000));
            return {
              infinite: running.filter((a) => a.effect?.getComputedTiming().iterations === Infinity).map(name),
              timeBased: running.filter((a) => a.timeline === document.timeline).map(name),
              rafPerSecond: window.__qa.raf - start,
            };
          });
          record.motion = motion;
          if (motion.infinite.length) add('warning', path, record.viewport, 'infinite animation under reduced motion', motion.infinite.slice(0, 5).join(', '));
          const finite = motion.timeBased.filter((n) => !motion.infinite.includes(n));
          if (finite.length) add('warning', path, record.viewport, 'animation still running after 3 s under reduced motion', finite.slice(0, 5).join(', '));
          if (motion.rafPerSecond > 20) add('warning', path, record.viewport, 'animation loop under reduced motion', `${motion.rafPerSecond} requestAnimationFrame callbacks per second without input`);
          record.screenshot = join(out, `${slug(path)}-${vp}-reduced.png`);
          await page.screenshot({ path: record.screenshot });
        } catch (error) {
          add('blocking', path, record.viewport, 'navigation', error.message.split('\n')[0].slice(0, 200));
        }
        pages.push(record);
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  const blocking = findings.filter((f) => f.severity === 'blocking').length;
  const warnings = findings.length - blocking;
  const report = { tool: 'visual-qa.mjs', base: base.href, playwright: loaded.name, date: new Date().toISOString(), summary: { blocking, warnings, axe: AxeBuilder ? 'ran' : 'not installed' }, pages, findings };
  const axeNote = AxeBuilder ? '' : ' @axe-core/playwright was not found, so only the built-in checks ran: this is not an accessibility pass.';
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const md = [
    `# Visual QA - ${base.href}`,
    '',
    `${blocking} blocking, ${warnings} warnings. Lab measurements in headless Chromium (${report.date}).${axeNote}`,
    '',
    '| Page | Viewport | Status | LCP (lab) | CLS (lab) | axe | Screenshot |',
    '|---|---|---|---|---|---|---|',
    ...pages.map((p) => `| ${cell(p.path)} | ${cell(p.viewport)} | ${p.status ?? '-'} | ${p.metrics?.lcp ? `${p.metrics.lcp.time} ms` : '-'} | ${p.metrics?.cls ?? '-'} | ${p.axe ?? '-'} | ${p.screenshot ? cell(p.screenshot) + (p.screenshotNote ? ` (${p.screenshotNote})` : '') : '-'} |`),
    '',
    '## Findings',
    '',
    ...(findings.length ? ['| Severity | Page | Viewport | Check | Detail |', '|---|---|---|---|---|',
      ...findings.map((f) => `| ${f.severity} | ${cell(f.page)} | ${cell(f.viewport)} | ${cell(f.check)} | ${cell(f.detail)} |`)] : ['None.']),
    '',
  ].join('\n');
  writeFileSync(join(out, 'report.md'), md);
  console.log(`visual-qa: ${blocking} blocking, ${warnings} warnings.${axeNote} Report: ${join(out, 'report.md')}`);
  return blocking ? 1 : 0;
}

main().then((code) => { process.exitCode = code; }, (error) => { console.error(error); process.exitCode = 2; });
