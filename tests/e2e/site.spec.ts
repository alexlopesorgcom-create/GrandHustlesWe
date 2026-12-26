import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

/**
 * Corporate site, Experience Lab and the SIGNATURE living guide. These pages are public:
 * no stored session. Every check looks at what a visitor sees or what the server stored.
 */

/** Same-origin paths linked from a page (hash and query dropped), excluding API and media URLs. */
async function internalLinks(page: Page): Promise<string[]> {
  const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
  const origin = new URL(page.url()).origin;
  const paths = new Set<string>();
  for (const h of hrefs) {
    const u = new URL(h);
    if (u.origin !== origin || u.pathname.startsWith('/api/')) continue;
    paths.add(u.pathname);
  }
  return [...paths].sort();
}

test('inicio: la intro se puede saltar y las ocho escenas están presentes', async ({ page }) => {
  const w = watchErrors(page);
  // quality=high forces the 3D path even where WebGL only runs in software (headless CI).
  await page.goto('/es?intro=1&quality=high');
  const html = page.locator('html');
  const played = (await html.getAttribute('data-intro')) === 'play';
  if (played) {
    // GENESIS: skippable with the button; the content behind it is usable afterwards.
    await page.getByRole('button', { name: /Saltar intro/ }).click();
    await expect(html).not.toHaveAttribute('data-intro', 'play');
  } else {
    test.info().annotations.push({ type: 'intro', description: 'La intro no se reprodujo (sin WebGL en este navegador): se comprueba la versión estática.' });
  }
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Beyond the');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ordinary.');
  await expect(page.getByText('INTELLIGENCE · INNOVATION · EVOLUTION').first()).toBeVisible();
  for (const id of ['identidad', 'divisiones', 'trabajo', 'lab', 'planes', 'contacto', 'evolucion']) {
    await expect(page.locator(`#${id}`), `escena #${id}`).toHaveCount(1);
  }
  w.expectNone();
});

test('inicio: la intro no se reproduce con movimiento reducido', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/es?intro=1');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', 'play');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await context.close();
});

test('digital world: once divisiones con teclado y estado real', async ({ page }) => {
  await page.goto('/es?intro=0#divisiones');
  const tabs = page.getByRole('tablist', { name: 'Divisiones de SHINOVARE' }).getByRole('tab');
  await expect(tabs).toHaveCount(11);
  await tabs.first().focus();
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.nth(1)).toBeFocused();
  const panel = page.getByRole('tabpanel');
  await expect(panel).toContainText('Control');
  // Every division shows one of the five delivery states, in words.
  await expect(panel.locator('.shv-status').filter({ hasText: /^(Implementado y probado|Implementado, pendiente de pruebas|En desarrollo|Pendiente de credenciales|Planificado)$/ })).toHaveCount(1);
});

test('digital world: la muestra enseña el material de cada división con sus parámetros reales', async ({ page }) => {
  await page.goto('/es?intro=0#divisiones');
  const tabs = page.getByRole('tablist', { name: 'Divisiones de SHINOVARE' }).getByRole('tab');
  const specimen = page.getByRole('tabpanel').getByRole('figure').filter({ hasText: 'Material' });
  // Studio is ceramic; Control is brushed platinum. The numbers are the 3D material's own values.
  await expect(specimen).toContainText('Cerámica');
  await expect(specimen).toContainText('clearcoat 1 · sheen 0.15');
  // The window shows the photograph of that material, rendered by the 3D engine.
  const still = specimen.locator('img.site-specimen__art--to');
  await expect(still).toHaveAttribute('src', /\/images\/materials\/ceramic-360\.webp$/);
  await tabs.nth(1).click();
  await expect(specimen).toContainText('Platino cepillado');
  await expect(specimen).toContainText('anisotropía 0.6 · roughness 0.32');
  await expect(still).toHaveAttribute('src', /\/images\/materials\/brushed-360\.webp$/);
  await expect.poll(() => still.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
});

test('inicio: el menú marca la sección que se está leyendo', async ({ page }) => {
  await page.goto('/es?intro=0');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  const goTo = (id: string) => page.evaluate((id) => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' }), id);
  await goTo('lab');
  await expect(nav.getByRole('link', { name: 'Lab' })).toHaveAttribute('aria-current', 'location');
  await goTo('planes');
  await expect(nav.getByRole('link', { name: 'Planes' })).toHaveAttribute('aria-current', 'location');
  await expect(nav.locator('[aria-current]')).toHaveCount(1);
});

test('trabajo: la comparación se mueve con el teclado y anuncia su posición', async ({ page }) => {
  await page.goto('/es?intro=0#trabajo');
  const slider = page.getByRole('slider', { name: 'Genérico frente a SIGNATURE' });
  await expect(slider).toHaveAttribute('aria-valuetext', '50% SHINOVARE SIGNATURE');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', '51% SHINOVARE SIGNATURE');
});

test('divisiones: el teatro tiene un acto por división, con su estado y su demostración', async ({ page }) => {
  await page.goto('/es?intro=0#divisiones');
  const acts = page.locator('.site-act');
  await expect(acts).toHaveCount(11);
  for (const act of await acts.all()) {
    await expect(act.locator('.shv-status')).toHaveCount(1);
    await expect(act.locator('.site-act__demo')).toHaveAttribute('href', /^#/);
  }
});

test('trabajo: el pedido de la mesa al panel dice en cada paso qué existe hoy y sigue el scroll', async ({ page }) => {
  const w = watchErrors(page);
  // quality=high forces the 3D path even where WebGL only runs in software (headless CI).
  await page.goto('/es?intro=0&quality=high#trabajo');
  const flow = page.locator('.site-flow');
  await expect(flow.locator('.site-flow__eyebrow')).toHaveText('SIMULACIÓN · DATOS FICTICIOS');
  const steps = flow.locator('.site-step');
  await expect(steps).toHaveCount(7);
  // Each step in words: the tag reading is planned, the charge waits for credentials.
  const states = ['Planificado', 'Prototipo', 'Implementado y probado', 'Pendiente de credenciales', 'Implementado y probado', 'Prototipo', 'Implementado y probado'];
  for (const [i, s] of states.entries()) await expect(steps.nth(i).locator('.shv-status')).toHaveText(s);
  await expect(flow.getByRole('link', { name: /Pedir en Casa Comal, en el Lab/ })).toHaveAttribute('href', '/lab/food');

  await flow.scrollIntoViewIfNeeded();
  const mode = () => flow.evaluate((el) => (el.hasAttribute('data-ready') ? 'live' : el.querySelector('.site-step__still img') ? 'still' : 'waiting'));
  await expect.poll(mode, { timeout: 60_000 }).not.toBe('waiting');
  if ((await mode()) === 'live') {
    await expect(flow.locator('.site-flow__canvas')).toHaveCSS('opacity', '1');
    await expect(flow.locator('.site-flow__badge')).toBeVisible();
    // The scroll runs the shot: with step 4 in the middle of the screen its mark is lit and its text shows.
    await steps.nth(3).evaluate((li) => {
      const r = li.getBoundingClientRect();
      window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2);
    });
    const marks = flow.locator('.site-flow__ticks li');
    await expect(marks.nth(3)).toHaveClass(/is-on/);
    await expect(marks.nth(0)).not.toHaveClass(/is-on/);
    await expect.poll(() => steps.nth(3).locator('.site-step__card').evaluate((c) => Number(getComputedStyle(c).opacity))).toBeGreaterThan(0.9);
    expect(await steps.nth(0).locator('.site-step__card').evaluate((c) => Number(getComputedStyle(c).opacity))).toBeLessThan(0.1);
  } else {
    test.info().annotations.push({ type: 'webgl', description: 'Sin WebGL en este navegador: se comprueban las imágenes fijas.' });
  }
  w.expectNone();
});

test('inicio: con movimiento reducido las divisiones y el pedido son imágenes fijas, sin 3D', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const w = watchErrors(page);
  await page.goto('/es?intro=0&quality=high');
  for (const [film, attr, n] of [['.site-theatre', 'data-theatre', 11], ['.site-flow', 'data-flow', 7]] as const) {
    const root = page.locator(film);
    await root.scrollIntoViewIfNeeded();
    await expect(root).not.toHaveAttribute(attr, 'live');
    const imgs = root.locator('.site-act__still img, .site-step__still img');
    await expect(imgs).toHaveCount(n);
    for (const img of await imgs.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0), `${film}: imagen sin cargar`).toBe(true);
    }
  }
  w.expectNone();
  await context.close();
});

test('inicio: con movimiento reducido no queda nada animándose y la marca se queda en 2D', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const w = watchErrors(page);
  // quality=high would force the 3D scene; reduced motion still wins.
  await page.goto('/es?quality=high');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  // Walk the page so every reveal, poster and scroll scene has been on screen once.
  for (const id of ['divisiones', 'trabajo', 'lab', 'planes', 'contacto', 'evolucion']) {
    await page.evaluate((id) => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' }), id);
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(400);
  // Time-based animations only: a scroll-linked indicator (the reading progress) follows the hand.
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running' && a.timeline === document.timeline)
      .map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'script'),
  );
  expect(running).toEqual([]);
  expect(await page.locator('html').getAttribute('data-mark3d')).toBeNull();
  // The photograph of the mark stays: loaded, shown, and nothing over it.
  const poster = page.locator('[data-mark-slot="hero"] > .site-mark-poster');
  await expect.poll(() => poster.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  expect(await poster.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  w.expectNone();
  await context.close();
});

test('inicio: un salto a una sección aterriza en ella, también antes de que se maqueten las de abajo', async ({ page }) => {
  // The sections below the hero are laid out after load, one per idle moment. A slower CPU keeps
  // that window open long enough to jump inside it.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/es?intro=0', { waitUntil: 'domcontentloaded' });
  // An in-page link, as the menu has (on phones the menu's own links sit in a closed panel).
  const jump = (id: string) =>
    page.evaluate((id) => {
      const a = document.createElement('a');
      a.href = `#${id}`;
      a.textContent = id;
      document.body.append(a);
      a.click();
      a.remove();
    }, id);
  // Within half a pixel of the top; `+ 0` turns a rounded -0 (a sub-pixel overshoot) into 0.
  const top = (id: string) => page.evaluate((id) => Math.round(document.getElementById(id)!.getBoundingClientRect().top) + 0, id);
  await jump('planes');
  await expect.poll(() => top('planes')).toBe(0);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await expect(page.locator('main [data-cv]:not([data-cv-done])')).toHaveCount(0);
  for (const id of ['contacto', 'trabajo', 'evolucion', 'divisiones']) {
    await jump(id);
    await expect.poll(() => top(id)).toBe(0);
  }
});

test('inicio: lo que sale de pantalla deja de animarse y sigue al volver', async ({ page }) => {
  await page.goto('/es?intro=0');
  // Wait for the sections below the hero to be laid out, so their animations exist.
  await expect(page.locator('main [data-cv]:not([data-cv-done])')).toHaveCount(0);
  const poster = page.locator('.control-poster');
  // Animations inside the poster by play state (CSS animations of its elements and pseudo-elements).
  const states = () =>
    poster.evaluate((root) => {
      const mine = document.getAnimations().filter((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target;
        return t instanceof Element && root.contains(t);
      });
      return { running: mine.filter((a) => a.playState === 'running').length, paused: mine.filter((a) => a.playState === 'paused').length };
    });
  await expect(page.locator('.site-hero')).toHaveAttribute('data-playing', '');
  await expect(poster).not.toHaveAttribute('data-playing', '');
  await expect.poll(states).toMatchObject({ running: 0 });
  expect((await states()).paused).toBeGreaterThan(0);
  await poster.scrollIntoViewIfNeeded();
  await expect(poster).toHaveAttribute('data-playing', '');
  await expect.poll(async () => (await states()).running).toBeGreaterThan(0);
  await expect(page.locator('.site-hero')).not.toHaveAttribute('data-playing', '');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(poster).not.toHaveAttribute('data-playing', '');
  await expect.poll(states).toMatchObject({ running: 0 });
});

test('trabajo: el póster de Control mantiene el contraste en todo su ciclo', async ({ page }) => {
  await page.goto('/es?intro=0');
  const poster = page.locator('.control-poster');
  await poster.scrollIntoViewIfNeeded();
  await expect(poster).toHaveAttribute('data-playing', '');
  // The section fades in when it arrives; sample once the poster is fully opaque.
  const opacity = () =>
    poster.evaluate((el) => {
      let o = 1;
      for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o;
    });
  await expect.poll(opacity).toBe(1);
  // Every 250 ms of the 10 s loop, frozen at that moment: no label or figure may pass through a
  // state that fails contrast (a cross-fade leaves text half transparent for a few frames).
  const failing: string[] = [];
  for (let t = 0; t < 10_000; t += 250) {
    await poster.evaluate((root, t) => {
      for (const a of document.getAnimations()) {
        const el = (a.effect as KeyframeEffect | null)?.target;
        if (el instanceof Element && root.contains(el)) {
          a.pause();
          a.currentTime = t;
        }
      }
    }, t);
    const { violations } = await new AxeBuilder({ page }).include('.control-poster').withRules(['color-contrast']).analyze();
    for (const v of violations) for (const n of v.nodes) failing.push(`${t} ms: ${n.target.join(' ')}`);
  }
  expect(failing).toEqual([]);
});

test('trabajo: el póster de Atelier Flora llega con el envoltorio y dibuja el ramo al acercarse', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/es?intro=0');
  const poster = page.locator('.flora-poster');
  // The HTML carries the wrap alone, which is also the first frame of the animation.
  await expect(poster.locator('.flora-poster__art')).toHaveCount(1);
  await expect(poster.locator('.flora-poster__in')).toHaveCount(0);
  await poster.scrollIntoViewIfNeeded();
  await expect(poster.locator('.flora-poster__in').first()).toBeAttached();
  expect(await poster.locator('.flora-poster__in').count()).toBeGreaterThan(10);
  w.expectNone();
});

test('sin enlaces rotos en el sitio, el Lab y la guía (ES y EN)', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const start of ['/', '/es', '/en', '/lab', '/en/lab', '/signature', '/en/signature']) {
    await page.goto(`${start}${start.includes('?') ? '&' : '?'}intro=0`);
    for (const path of await internalLinks(page)) seen.add(path);
  }
  expect(seen.size).toBeGreaterThan(8);
  const broken: string[] = [];
  for (const path of seen) {
    const res = await request.get(path, { maxRedirects: 0 });
    // /control redirects anonymous visitors to the login page: a redirect is not a broken link.
    if (res.status() >= 400) broken.push(`${path} → ${res.status()}`);
  }
  expect(broken).toEqual([]);
});

test('lab: Flora y las seis experiencias son enlaces; Architecture muestra su estado', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/lab');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Prueba la tecnología sin registrarte.');
  const tiles = page.locator('.site-lab > li');
  await expect(tiles).toHaveCount(8);
  await expect(page.locator('.site-lab a')).toHaveCount(7);
  // Each tile opens on a photograph of its object, and every one of them loads.
  const covers = page.locator('.site-lab__cover img');
  await expect(covers).toHaveCount(8);
  for (const img of await covers.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
  }
  const tile = page.locator('.site-lab a').first();
  await expect(tile).toHaveAttribute('href', '/lab/flora');
  await expect(tile).toHaveAccessibleName(/^Atelier Flora .*Abrir/);
  await expect(page.locator('.site-lab a[href="/lab/beauty"]')).toHaveCount(1);
  await expect(tiles.filter({ hasText: 'Architecture' })).toContainText('Planificado');
  await expect(tiles.filter({ hasText: 'Architecture' }).locator('a')).toHaveCount(0);
  // What is not available is said plainly.
  await expect(page.getByText('No está publicada en App Store ni en Google Play.')).toBeVisible();
  await expect(page.getByText('Pagos con Stripe o Square').locator('..')).toContainText('Pendiente de credenciales');
  w.expectNone();
});

test('lab en inglés: rutas en inglés y aviso del idioma de las demos', async ({ page }) => {
  await page.goto('/en/lab');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Try the technology without signing up.');
  await expect(page.getByText('Store interface in Spanish.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Español', exact: true }).first()).toHaveAttribute('href', '/lab');
});

test('lab coche: la luz del estudio gira alrededor del coche y mueve los reflejos', async ({ page }) => {
  const w = watchErrors(page);
  // quality=high forces the 3D path even where WebGL only runs in software (headless CI).
  await page.goto('/lab/automotive?quality=high');
  const stage = page.locator('.car__stage');
  await expect(stage).toHaveAttribute('data-mode', /^(3d|still)$/, { timeout: 60_000 });
  const light = page.getByRole('slider', { name: 'Luz', exact: true });
  if ((await stage.getAttribute('data-mode')) !== '3d') {
    // The still image keeps the light it was taken with: there is nothing to turn.
    await expect(light).toHaveCount(0);
    test.info().annotations.push({ type: 'webgl', description: 'Sin WebGL en este navegador: se comprueba que no hay control de luz.' });
    return;
  }
  const canvas = stage.locator('canvas');
  // Once the car has arrived the picture stops changing (the loop sleeps).
  await expect
    .poll(async () => {
      const a = await canvas.screenshot();
      await page.waitForTimeout(600);
      return Buffer.compare(a, await canvas.screenshot());
    }, { timeout: 40_000 })
    .toBe(0);
  const before = await canvas.screenshot();
  await light.fill('140');
  await expect(light).toHaveAttribute('aria-valuetext', 'Girada 140°');
  await expect(page.locator('.lab-light output')).toHaveText('Girada 140°');
  await expect.poll(async () => Buffer.compare(before, await canvas.screenshot()), { timeout: 15_000, message: 'la luz no cambió el dibujo' }).not.toBe(0);
  await expect(page.getByRole('button', { name: 'Pasar la luz' })).toBeVisible();
  w.expectNone();
});

test('lab coche: con movimiento reducido la luz cambia de una vez y no hay barrido', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const w = watchErrors(page);
  await page.goto('/lab/automotive?quality=high');
  const stage = page.locator('.car__stage');
  await expect(stage).toHaveAttribute('data-mode', /^(3d|still)$/, { timeout: 60_000 });
  test.skip((await stage.getAttribute('data-mode')) !== '3d', 'Sin WebGL en este navegador: no hay 3D que comprobar.');
  await expect(page.getByRole('button', { name: 'Pasar la luz' })).toHaveCount(0);
  const canvas = stage.locator('canvas');
  await page.waitForTimeout(600);
  const before = await canvas.screenshot();
  await page.getByRole('slider', { name: 'Luz', exact: true }).fill('140');
  await page.waitForTimeout(600);
  const after = await canvas.screenshot();
  expect(Buffer.compare(before, after), 'la luz no cambió el dibujo').not.toBe(0);
  await page.waitForTimeout(1200);
  expect(Buffer.compare(after, await canvas.screenshot()), 'el 3D se mueve después del cambio').toBe(0);
  w.expectNone();
  await context.close();
});

test('lab bebida: el vaso 3D sustituye al dibujo, se mueve y sigue la receta', async ({ page }) => {
  const w = watchErrors(page);
  // quality=high forces the 3D path even where WebGL only runs in software (headless CI).
  await page.goto('/lab/beverage?quality=high');
  const stage = page.locator('.bev__stage');
  await expect(stage).toHaveAttribute('data-mode', /^(3d|still)$/, { timeout: 60_000 });
  const mode = await stage.getAttribute('data-mode');
  const canvas = stage.locator('canvas.lab-stage__canvas');
  if (mode === '3d') {
    await expect(canvas).toHaveCSS('opacity', '1');
    // Both layers of the drawing (behind and in front of the glass) give way to the 3D drink.
    for (const art of await stage.locator('.bev__art').all()) await expect(art).toHaveCSS('opacity', '0');
    // The bubbles rise: two frames apart, the picture is not the same.
    const a = await canvas.screenshot();
    await page.waitForTimeout(800);
    expect(Buffer.compare(a, await canvas.screenshot()), 'el 3D no se mueve').not.toBe(0);
  } else {
    test.info().annotations.push({ type: 'webgl', description: 'Sin WebGL en este navegador: se comprueba el dibujo.' });
  }
  // The stage describes the drink it shows, in 3D and in the drawing.
  await page.getByRole('button', { name: 'Pepino' }).click();
  await expect(stage).toHaveAttribute('aria-label', /con .*pepino/);
  await page.getByRole('radio', { name: 'Yerba mate' }).click();
  await expect(stage).toHaveAttribute('aria-label', /^Vaso de tónico de yerba mate/);
  await expect(stage).toHaveAttribute('data-mode', mode!);
  w.expectNone();
});

test('lab bebida: con movimiento reducido el vaso 3D es una imagen fija', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const w = watchErrors(page);
  await page.goto('/lab/beverage?quality=high');
  const stage = page.locator('.bev__stage');
  await expect(stage).toHaveAttribute('data-mode', /^(3d|still)$/, { timeout: 60_000 });
  test.skip((await stage.getAttribute('data-mode')) !== '3d', 'Sin WebGL en este navegador: no hay 3D que comprobar.');
  const canvas = stage.locator('canvas.lab-stage__canvas');
  for (const art of await stage.locator('.bev__art').all()) await expect(art).toHaveCSS('opacity', '0');
  await page.waitForTimeout(500);
  const still = await canvas.screenshot();
  await page.waitForTimeout(1200);
  expect(Buffer.compare(still, await canvas.screenshot()), 'el 3D se mueve con movimiento reducido').toBe(0);
  // A change is drawn at once, without the drop, and the picture stays still afterwards.
  await page.getByRole('button', { name: 'Pepino' }).click();
  await page.waitForTimeout(600);
  const changed = await canvas.screenshot();
  expect(Buffer.compare(still, changed), 'el cambio no se dibujó').not.toBe(0);
  await page.waitForTimeout(1200);
  expect(Buffer.compare(changed, await canvas.screenshot()), 'el 3D se mueve después del cambio').toBe(0);
  w.expectNone();
  await context.close();
});

/** CSS animations of a Lab stage, its pseudo-elements and its children, by state. */
async function stageLoops(page: Page, stage: string): Promise<{ running: string[]; paused: string[] }> {
  return page.locator(stage).evaluate((el) => {
    const all = el.getAnimations({ subtree: true }) as CSSAnimation[];
    const of = (state: AnimationPlayState) => all.filter((a) => a.playState === state).map((a) => a.animationName);
    return { running: of('running'), paused: of('paused') };
  });
}

/** Records, frame by frame, the top (relative to the stage) of the botanical the next click adds. */
async function watchDrop(page: Page): Promise<() => Promise<number[]>> {
  await page.locator('.bev__stage').evaluate((el) => {
    const before = new Set(el.querySelectorAll('.bev__botanical[data-on]'));
    const tops: number[] = [];
    (window as unknown as { __drop: number[] }).__drop = tops;
    const t0 = performance.now();
    const tick = () => {
      const g = [...el.querySelectorAll('.bev__botanical[data-on]')].find((n) => !before.has(n));
      if (g) tops.push(g.getBoundingClientRect().top - el.getBoundingClientRect().top);
      if (performance.now() - t0 < 2500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  return async () => {
    await page.waitForTimeout(2600);
    return page.evaluate(() => (window as unknown as { __drop: number[] }).__drop);
  };
}

test('lab bebida: en el nivel bajo el dibujo hace de respaldo y sigue la receta sin redibujarse solo', async ({ page }) => {
  const w = watchErrors(page);
  // quality=low is the tier of the devices that do not run the 3D: the drawing is what they see.
  await page.goto('/lab/beverage?quality=low');
  const stage = page.locator('.bev__stage');
  await expect(stage).toHaveAttribute('data-mode', 'still');
  for (const art of await stage.locator('.bev__art').all()) await expect(art).toHaveCSS('opacity', '1');
  // Nothing loops inside the drawing: a loop there repaints it on every frame.
  const inner = await stage.evaluate((el) => [...el.querySelectorAll('.bev__tint, .bev__botanical')].flatMap((n) => n.getAnimations()).length);
  expect(inner, 'algo se anima dentro del dibujo').toBe(0);
  // Each base keeps the glow it was given: nothing replaces its opacity.
  await page.getByRole('radio', { name: 'Agua mineral' }).click();
  const glow = stage.locator('use.bev__tint');
  await expect
    .poll(() => glow.evaluate((u) => Math.abs(Number(getComputedStyle(u).opacity) - Number(u.style.opacity))))
    .toBeLessThan(0.01);
  // A chosen botanical drops into the drink.
  const drop = await watchDrop(page);
  await page.getByRole('button', { name: 'Pepino' }).click();
  const tops = await drop();
  expect(tops.length, 'la guarnición no apareció').toBeGreaterThan(5);
  expect(tops[tops.length - 1]! - Math.min(...tops), 'la guarnición apareció en su sitio, sin caer').toBeGreaterThan(60);
  // On screen the stage's light and float run; off screen they stop, and they go on when it is back.
  expect((await stageLoops(page, '.bev__stage')).running.length).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(async () => (await stageLoops(page, '.bev__stage')).running).toEqual([]);
  await stage.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await stageLoops(page, '.bev__stage')).running.length).toBeGreaterThan(0);
  w.expectNone();
});

/** A context with motion reduced by the system setting, or by the choice stored on the page. */
async function reducedContext(browser: import('@playwright/test').Browser, by: 'system' | 'page') {
  const context = await browser.newContext({ reducedMotion: by === 'system' ? 'reduce' : 'no-preference', viewport: { width: 1440, height: 900 } });
  if (by === 'page') await context.addInitScript(() => localStorage.setItem('shv:motion', 'reduced'));
  return context;
}

for (const by of ['system', 'page'] as const) {
  test(`lab bebida: con movimiento reducido (${by === 'system' ? 'del sistema' : 'elegido en la página'}) el dibujo está quieto y la guarnición aparece en su sitio`, async ({ browser }) => {
    const context = await reducedContext(browser, by);
    const page = await context.newPage();
    const w = watchErrors(page);
    await page.goto('/lab/beverage?quality=low');
    await expect(page.locator('.bev__stage')).toHaveAttribute('data-mode', 'still');
    await expect.poll(async () => (await stageLoops(page, '.bev__stage')).running, 'algo se anima con movimiento reducido').toEqual([]);
    const drop = await watchDrop(page);
    await page.getByRole('button', { name: 'Pepino' }).click();
    const tops = await drop();
    expect(tops.length, 'la guarnición no apareció').toBeGreaterThan(5);
    expect(Math.max(...tops) - Math.min(...tops), 'la guarnición se movió').toBeLessThan(2);
    w.expectNone();
    await context.close();
  });
}

/** The still photo a stage falls back to: shown, loaded and not moving. */
async function expectPosterStill(stage: Locator) {
  const posters = stage.locator('img.lab-stage__poster');
  await expect
    .poll(() => posters.evaluateAll((imgs) => imgs.filter((i) => getComputedStyle(i).opacity === '1' && (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0).length), 'no se ve la foto fija')
    .toBeGreaterThan(0);
  expect(await posters.evaluateAll((imgs) => imgs.flatMap((i) => i.getAnimations()).length), 'la foto fija se mueve').toBe(0);
}

test('lab coche: en el nivel bajo la foto fija hace de respaldo, quieta; su luz para fuera de pantalla y no corre con movimiento reducido', async ({ browser }) => {
  for (const motion of ['full', 'system', 'page'] as const) {
    const context = motion === 'full' ? await browser.newContext({ viewport: { width: 1440, height: 900 } }) : await reducedContext(browser, motion);
    const page = await context.newPage();
    const w = watchErrors(page);
    await page.goto('/lab/automotive?quality=low');
    const stage = page.locator('.car__stage');
    await expect(stage).toHaveAttribute('data-mode', 'still');
    await expectPosterStill(stage);
    if (motion === 'full') {
      expect((await stageLoops(page, '.car__stage')).running, 'la luz del escenario no corre').toContain('shv7-light');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect.poll(async () => (await stageLoops(page, '.car__stage')).running).toEqual([]);
    } else {
      await expect.poll(async () => (await stageLoops(page, '.car__stage')).running, `algo se anima (${motion})`).toEqual([]);
    }
    w.expectNone();
    await context.close();
  }
});

test('lab reloj: en el nivel bajo la foto fija hace de respaldo, quieta, sobre su cuadrícula de dibujo', async ({ browser }) => {
  for (const motion of ['full', 'system', 'page'] as const) {
    const context = motion === 'full' ? await browser.newContext({ viewport: { width: 1440, height: 900 } }) : await reducedContext(browser, motion);
    const page = await context.newPage();
    const w = watchErrors(page);
    await page.goto('/lab/luxury?quality=low');
    const stage = page.locator('.lux__stage');
    await expect(stage).toHaveAttribute('data-mode', 'still');
    await expectPosterStill(stage);
    // The drafting grid behind the watch is its stage's ::before: in sight, still and under the watch.
    const grid = await stage.evaluate((el) => {
      const cs = getComputedStyle(el, '::before');
      return { opacity: cs.opacity, transform: cs.transform, zIndex: cs.zIndex, animation: cs.animationName, grid: cs.backgroundSize };
    });
    expect(grid, `la cuadrícula se mueve, se tapa o desaparece (${motion})`).toEqual({ opacity: '1', transform: 'none', zIndex: 'auto', animation: 'none', grid: '48px 48px, 48px 48px' });
    await expect.poll(async () => (await stageLoops(page, '.lux__stage')).running, `algo se anima en el escenario (${motion})`).toEqual([]);
    w.expectNone();
    await context.close();
  }
});

test('lab reloj: el reloj 3D sustituye a la foto, marcha y sigue la configuración', async ({ page }) => {
  const w = watchErrors(page);
  // quality=high forces the 3D path even where WebGL only runs in software (headless CI).
  await page.goto('/lab/luxury?quality=high');
  const stage = page.locator('.lux__stage');
  await expect(stage).toHaveAttribute('data-mode', /^(3d|still)$/, { timeout: 60_000 });
  const mode = await stage.getAttribute('data-mode');
  const canvas = stage.locator('canvas.lab-stage__canvas');
  if (mode === '3d') {
    await expect(canvas).toHaveCSS('opacity', '1');
    for (const img of await stage.locator('img.lab-stage__poster').all()) await expect(img).toHaveCSS('opacity', '0');
    // The movement runs (the seconds hand steps eight times a second): two frames apart, the picture differs.
    const a = await canvas.screenshot();
    await page.waitForTimeout(800);
    expect(Buffer.compare(a, await canvas.screenshot()), 'el 3D no se mueve').not.toBe(0);
  } else {
    test.info().annotations.push({ type: 'webgl', description: 'Sin WebGL en este navegador: se comprueban las fotos.' });
  }
  // The stage describes the watch it shows, assembled or in its parts.
  const live = page.locator('.lux p[aria-live="polite"]');
  await page.getByRole('radio', { name: 'Ónix' }).click();
  await expect(live).toContainText('esfera ónix');
  await page.locator('.lux__explode input[type="range"]').fill('100');
  await expect(live).toContainText('separado en sus piezas');
  await expect(stage).toHaveAttribute('data-mode', mode!);
  w.expectNone();
});

test('lab reloj: con movimiento reducido el reloj 3D es una imagen fija', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const w = watchErrors(page);
  await page.goto('/lab/luxury?quality=high');
  const stage = page.locator('.lux__stage');
  await expect(stage).toHaveAttribute('data-mode', /^(3d|still)$/, { timeout: 60_000 });
  test.skip((await stage.getAttribute('data-mode')) !== '3d', 'Sin WebGL en este navegador: no hay 3D que comprobar.');
  const canvas = stage.locator('canvas.lab-stage__canvas');
  await expect(canvas).toHaveCSS('opacity', '1');
  await page.waitForTimeout(500);
  const still = await canvas.screenshot();
  await page.waitForTimeout(1200);
  expect(Buffer.compare(still, await canvas.screenshot()), 'el 3D se mueve con movimiento reducido').toBe(0);
  // A change is drawn at once, and the picture stays still afterwards.
  await page.getByRole('radio', { name: 'Ónix' }).click();
  await page.waitForTimeout(600);
  const changed = await canvas.screenshot();
  expect(Buffer.compare(still, changed), 'el cambio no se dibujó').not.toBe(0);
  await page.waitForTimeout(1200);
  expect(Buffer.compare(changed, await canvas.screenshot()), 'el 3D se mueve después del cambio').toBe(0);
  w.expectNone();
  await context.close();
});

test('signature: el contraste se calcula a partir de los tokens', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/signature');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Un sistema.');
  const table = page.locator('#contrast table');
  // Body text: platinum-100 on obsidian-950. WCAG ratio computed from #e1e3e6 / #060709.
  const body = table.getByRole('row', { name: /Texto principal platinum-100/ });
  await expect(body).toContainText('15,67:1');
  await expect(body).toContainText('AAA texto');
  // No text role in either theme is below AA.
  await expect(table.getByText('No apto para texto')).toHaveCount(0);
  // The industries table says which accents are for large text only, instead of hiding it.
  await expect(page.locator('#industries').getByRole('row', { name: /Architecture/ })).toContainText('Solo texto grande');
  // The provisional mark is labelled as such.
  await expect(page.getByText(/Isotipo provisional/)).toBeVisible();
  w.expectNone();
});

test('signature: componentes accesibles y demostración de movimiento', async ({ page }) => {
  const w = watchErrors(page);
  await page.goto('/signature#components');
  const play = page.locator('#components');

  // Field: error only after leaving the field, announced and tied to the input.
  const email = play.getByLabel('Correo electrónico');
  await email.fill('nombre@');
  await email.blur();
  await expect(play.locator('.shv-field__error[role="alert"]')).toHaveText(/Escribe un correo válido/);
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await email.fill('nombre@dominio.com');
  await expect(email).not.toHaveAttribute('aria-invalid', 'true');

  // Segmented: radios with arrow keys.
  const pickup = play.getByRole('radio', { name: 'Recogida' });
  await pickup.focus();
  await page.keyboard.press('ArrowRight');
  await expect(play.getByRole('radio', { name: 'Envío' })).toHaveAttribute('aria-checked', 'true');
  await expect(play.getByRole('radio', { name: 'Envío' })).toBeFocused();

  // Chip and switch expose their state.
  const chip = play.getByRole('button', { name: 'Tulipanes' });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  const sw = play.getByRole('switch', { name: 'Aceptar pedidos' });
  await sw.press('Space');
  await expect(sw).toHaveAttribute('aria-checked', 'false');

  // Toast: announced in a polite live region.
  await play.getByRole('button', { name: 'Mostrar: Correcto' }).click();
  await expect(page.locator('.shv-toasts[aria-live="polite"]')).toContainText('Pedido marcado como listo.');

  // Motion: the demo dots travel the whole track with each SIGNATURE curve.
  const dot = page.locator('.sg-curve__dot').first();
  const before = await dot.boundingBox();
  await page.getByRole('button', { name: /Reproducir/ }).click();
  await expect
    .poll(async () => ((await dot.boundingBox())?.x ?? 0) - (before?.x ?? 0), { timeout: 4000 })
    .toBeGreaterThan(200);
  w.expectNone();
});

test('signature: con movimiento reducido la demo lo dice y no anima', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/signature#motion');
  await expect(page.getByText('Movimiento reducido activo')).toBeVisible();
  await expect(page.locator('.sg-curve__dot').first()).toHaveCSS('transition-property', /none|all/);
  await context.close();
});

test('pie de página: la preferencia de movimiento se guarda', async ({ page }) => {
  await page.goto('/lab');
  await page.getByRole('radio', { name: 'Reducido' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.getByRole('radio', { name: 'Reducido' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Completo' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
});

test('contacto: el mensaje describe lo que pasó realmente con la solicitud', async ({ page }) => {
  const w = watchErrors(page, [/status of 429/]);
  await page.goto('/es?intro=0#contacto');
  const form = page.locator('#contacto form');

  // Validation happens in the browser first: nothing is sent and no request of the hourly quota is spent.
  let sent = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/api/leads')) sent++;
  });
  await form.getByRole('button', { name: /Enviar solicitud/ }).click();
  await expect(page.locator('#contact-status')).toContainText('No se ha enviado nada.');
  await expect(form.getByLabel('Nombre')).toBeFocused();
  await expect(form.locator('.shv-field__error').first()).toBeVisible();
  expect(sent).toBe(0);

  await form.getByLabel('Nombre').fill('Prueba E2E Sitio');
  await form.getByLabel('Correo').fill('e2e-sitio@example.test');
  await form.getByLabel('Industria').selectOption({ index: 1 });
  await form.getByLabel('Cuéntanos tu idea').fill('Solicitud creada por la suite E2E para comprobar el formulario.');
  await form.getByRole('checkbox').check();
  const responsePromise = page.waitForResponse((r) => r.url().endsWith('/api/leads') && r.request().method() === 'POST');
  await form.getByRole('button', { name: /Enviar solicitud/ }).click();
  const response = await responsePromise;
  const status = page.locator('#contact-status');

  if (response.status() === 429) {
    // The public limit is 5 requests per hour per connection; the message must say so, not claim success.
    await expect(status).toContainText('Demasiadas solicitudes');
    await expect(status).not.toContainText('Solicitud guardada');
    test.info().annotations.push({ type: 'rate-limit', description: 'Límite de 5 solicitudes por hora alcanzado en esta ejecución.' });
    return;
  }
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { reference: string; stored: boolean; persistent: boolean; notification: string };
  expect(body.stored).toBe(true);
  await expect(status).toContainText(`Solicitud guardada — referencia ${body.reference}`);
  if (body.notification === 'not_configured') await expect(status).toContainText('El aviso por correo no está configurado');
  if (!body.persistent) await expect(status).toContainText('base de datos temporal');
  w.expectNone();
});

test('la raíz abre la versión en inglés; la portada en español está en /es', async ({ page, request }) => {
  const res = await request.get('/?intro=0', { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()['location']).toMatch(/\/en\?intro=0$/);
  await page.goto('/?intro=0');
  await expect(page).toHaveURL(/\/en\?intro=0$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('link', { name: 'ES — View in Spanish' })).toHaveAttribute('href', '/es');
  // The bar speaks English too, and a shared link shows the hero's picture.
  await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'SHINOVARE GROUP — home' })).toBeVisible();
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toMatch(/\/og\/shinovare\.jpg$/);
  expect((await request.get(new URL(og!).pathname)).status()).toBe(200);
  await page.goto('/es?intro=0');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('link', { name: 'EN — Ver en inglés' })).toHaveAttribute('href', '/en');
});
