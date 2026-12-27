'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, Chip, Field, Segmented, formatMoney } from '@shinovare/design-system/react';
import { Spring } from '@shinovare/motion-engine';
import type { Lang } from '@/lib/content/site';
import {
  BASES,
  BASE_COLOR,
  BEVERAGE_COPY,
  BOTANICALS,
  BOTANICAL_PRICE,
  CASE_SIZES,
  DEFAULT_TONIC,
  FIZZ,
  LABEL_MAX,
  MAX_BOTANICALS,
  MAX_CASES,
  SWEETNESS,
  bottlePrice,
  casePrice,
  orderTotal,
  parseTonic,
  sanitizeLabel,
  toggleBotanical,
  tonicCode,
  tonicColour,
  tonicQuery,
  type BotanicalId,
  type CaseSize,
  type Level,
  type TonicConfig,
} from '@/lib/lab/beverage';
import { LINE_FLAVOURS, type LineFlavour, type LineId } from '@/lib/lab/brote-line';
import { replaceQuery, useMotionReduced } from '../client';
import { Stepper } from '../Stepper';
import { copyCurrentLink, useLabScene } from '../useLabScene';
import { BotanicalIcon, TonicBack, TonicFront } from './TonicArt';
import { GLASS, liquidPaths } from './geometry';
import type { BubbleField } from './bubbles';
import type { DrinkLabel, DrinkScene } from './drink-scene';
import './beverage.css';

/** Where each botanical breaks the surface, for its splash. */
const SPLASH_X: Record<BotanicalId, number> = { lime: 340, cucumber: 222, ginger: 304, rosemary: 384, grapefruit: 414, lavender: 226 };
/** A slosh that rings a few times and settles: about 1.5 Hz, lightly damped. */
const SLOSH = { stiffness: 90, damping: 4.6, mass: 1 };
const LEVEL = { stiffness: 60, damping: 13, mass: 1 };
const DROP = { stiffness: 210, damping: 15, mass: 1 };

const levelFor = (n: number) => GLASS.surface - GLASS.rise * n;
/** Repeated changes add up, but the drink never tilts past what a hand would do to a glass. */
const clampKick = (v: number) => Math.max(-1.3, Math.min(1.3, v));
/** The level drawn on the server, for the default recipe. */
const LEVEL0 = levelFor(DEFAULT_TONIC.botanicals.length);

/**
 * `?still=bottle&line=<flavour>`: the bottle of a flavour of La línea Brote alone, lit as a product
 * still, for scripts/lab-posters.mjs (reel). Its label is printed in Spanish, as on every bottle.
 */
function bottleStill(): LineFlavour | null {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  if (q.get('still') !== 'bottle') return null;
  return LINE_FLAVOURS[q.get('line') as LineId] ?? null;
}

/**
 * Brote · make your tonic. The drink is drawn in SVG on the server, so the first paint already
 * shows it; bubbles are a Canvas 2D layer between the drink and the front of the glass. Where the
 * device can draw it, a 3D scene of the same drink (glass, ice, fruit, bottle) loads near the screen
 * and takes over; elsewhere the drawing stays. Changes slosh the liquid and splash bubbles; with
 * reduced motion the drink simply updates.
 */
export function BeverageExperience({ lang }: { lang: Lang }) {
  const t = BEVERAGE_COPY[lang];
  const locale = lang === 'es' ? 'es-US' : 'en-US';
  const money = (cents: number) => formatMoney(cents, 'USD', locale);
  const reduced = useMotionReduced();
  const [config, setConfigState] = useState<TonicConfig>(DEFAULT_TONIC);
  const [ticket, setTicket] = useState(false);
  const [status, setStatus] = useState('');
  const titleId = useId();
  const botsId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const surfaceRef = useRef<SVGPathElement>(null);
  const veilRef = useRef<SVGPathElement>(null);
  const meniscusRef = useRef<SVGPathElement>(null);
  const iceRef = useRef<SVGGElement>(null);
  const botRefs = useRef(new Map<BotanicalId, SVGGElement>());
  const bubbles = useRef<BubbleField | null>(null);
  const syncBubbles = useRef<() => void>(() => {});
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const configRef = useRef(config);
  configRef.current = config;

  /** What the bottle's label says, as the drawing prints it. */
  const labelOf = useCallback(
    (c: TonicConfig): DrinkLabel => ({
      base: t.bases[c.base],
      botanicals: c.botanicals.length ? c.botanicals.map((b) => t.botanicalNames[b]).join(' · ') : '—',
      name: c.label.trim() || t.houseLabel,
      line: t.bottleLine,
      code: tonicCode(c),
    }),
    [t],
  );
  const still = useRef<LineFlavour | null | undefined>(undefined);
  if (still.current === undefined && typeof window !== 'undefined') still.current = bottleStill();
  const { mode, scene } = useLabScene<DrinkScene>(stageRef, glRef, async (canvas, ctx) => {
    const { createDrinkScene } = await import('./drink-scene');
    const line = still.current;
    if (line) {
      const es = BEVERAGE_COPY.es;
      const config = { ...configRef.current, ...line.recipe };
      const label = { base: line.label.base, botanicals: line.label.botanicals, name: es.houseLabel, line: es.bottleLine, code: line.label.code };
      return createDrinkScene(canvas, { tier: ctx.tier, reduced: true, config, label, isolate: true, tint: line.drink });
    }
    return createDrinkScene(canvas, { tier: ctx.tier, reduced: ctx.reduced, config: configRef.current, label: labelOf(configRef.current) });
  });
  /** In 3D the drawing is hidden: its motion and its bubbles stop. */
  const in3d = useRef(false);
  in3d.current = mode === '3d';

  // Springs for the drink: tilt of the surface (slope), its height, and each botanical's fall.
  const motion = useRef<{ tilt: Spring; level: Spring; drops: Map<BotanicalId, { s: Spring; landed: boolean }>; raf: number; last: number } | null>(null);
  if (!motion.current) {
    motion.current = { tilt: new Spring(0, SLOSH), level: new Spring(LEVEL0, LEVEL), drops: new Map(), raf: 0, last: 0 };
  }

  const apply = useCallback(() => {
    const m = motion.current!;
    const y = m.level.value;
    const slope = m.tilt.value;
    const p = liquidPaths(y, slope);
    bodyRef.current?.setAttribute('d', p.body);
    veilRef.current?.setAttribute('d', p.body);
    surfaceRef.current?.setAttribute('d', p.surface);
    meniscusRef.current?.setAttribute('d', p.meniscus);
    // The ice rides the surface.
    iceRef.current?.setAttribute('transform', `translate(0 ${(y - GLASS.surface).toFixed(2)}) rotate(${(slope * 45).toFixed(2)} ${GLASS.cx} ${y.toFixed(1)})`);
    for (const [id, d] of m.drops) botRefs.current.get(id)?.setAttribute('transform', `translate(0 ${d.s.value.toFixed(2)})`);
    bubbles.current?.setSurface(y, slope);
  }, []);

  const frame = useCallback(
    (now: number) => {
      const m = motion.current!;
      m.raf = 0;
      const dt = m.last ? Math.min(1 / 30, (now - m.last) / 1000) : 1 / 60;
      m.last = now;
      let busy = !m.tilt.step(dt);
      busy = !m.level.step(dt) || busy;
      for (const [id, d] of m.drops) {
        busy = !d.s.step(dt) || busy;
        if (!d.landed && d.s.value > -10) {
          // It reaches the drink: a splash of bubbles and a slosh away from where it fell.
          d.landed = true;
          bubbles.current?.burst(SPLASH_X[id], m.level.value + 14, 16);
          m.tilt.velocity = clampKick(m.tilt.velocity + (SPLASH_X[id] > GLASS.cx ? 1 : -1) * 0.75);
          busy = true;
        }
      }
      apply();
      if (busy) m.raf = requestAnimationFrame(frame);
      else m.last = 0;
    },
    [apply],
  );

  const wake = useCallback(() => {
    const m = motion.current!;
    if (reducedRef.current || in3d.current) {
      m.tilt.jump(0);
      m.level.jump(m.level.target);
      for (const d of m.drops.values()) d.s.jump(0);
      apply();
      return;
    }
    if (!m.raf) m.raf = requestAnimationFrame(frame);
  }, [apply, frame]);

  const kick = (amount: number) => {
    if (reducedRef.current) return;
    const tilt = motion.current!.tilt;
    tilt.velocity = clampKick(tilt.velocity + (Math.random() < 0.5 ? -1 : 1) * amount);
  };

  // A shared link opens its order, without animating towards it: colour transitions are off for
  // the first sync.
  useEffect(() => {
    const c = parseTonic(new URLSearchParams(location.search));
    const stage = stageRef.current;
    if (stage) stage.dataset.instant = '';
    setConfigState(c);
    motion.current!.level.jump(levelFor(c.botanicals.length));
    apply();
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        if (stage) delete stage.dataset.instant;
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [apply]);

  // Bubbles: created on the client; they run only while the glass is on screen.
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    let field: BubbleField | null = null;
    let visible = false;
    let cancelled = false;
    const sync = () => field?.setActive(visible && document.visibilityState === 'visible' && !in3d.current);
    syncBubbles.current = sync;
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      sync();
    });
    void import('./bubbles').then(({ createBubbles }) => {
      if (cancelled) return;
      const c = parseTonic(new URLSearchParams(location.search));
      field = createBubbles(canvas, { fizz: c.fizz, surface: levelFor(c.botanicals.length), reduced: reducedRef.current });
      bubbles.current = field;
      stage.dataset.ready = '';
      io.observe(stage);
    });
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelled = true;
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      field?.dispose();
      bubbles.current = null;
      syncBubbles.current = () => {};
      const m = motion.current;
      if (m?.raf) cancelAnimationFrame(m.raf);
      if (m) m.raf = 0;
    };
  }, []);

  useEffect(() => {
    bubbles.current?.setReduced(reduced);
    wake();
  }, [reduced, wake]);

  const update = (next: TonicConfig, effect?: () => void) => {
    setConfigState(next);
    replaceQuery(['base', 'bot', 'sweet', 'fizz', 'label', 'size', 'cases'], new URLSearchParams(tonicQuery(next)));
    effect?.();
  };

  const setBase = (base: TonicConfig['base']) =>
    update({ ...config, base }, () => {
      // A new base is a new pour: bubbles from the bottom, the drink rocks.
      bubbles.current?.burst(GLASS.cx, GLASS.innerBottom - 24, 34);
      kick(0.9);
      wake();
    });

  const toggle = (id: BotanicalId) => {
    const botanicals = toggleBotanical(config.botanicals, id);
    if (botanicals === config.botanicals) return;
    const adding = botanicals.includes(id);
    update({ ...config, botanicals }, () => {
      const m = motion.current!;
      m.level.set(levelFor(botanicals.length));
      if (adding && !reducedRef.current) {
        m.drops.set(id, { s: new Spring(-300, DROP).set(0), landed: false });
      } else {
        m.drops.delete(id);
        botRefs.current.get(id)?.setAttribute('transform', 'translate(0 0)');
        kick(0.35);
      }
      wake();
    });
  };

  const setSweet = (sweet: Level) =>
    update({ ...config, sweet }, () => {
      kick(0.4);
      wake();
    });
  const setFizz = (fizz: Level) =>
    update({ ...config, fizz }, () => {
      bubbles.current?.setFizz(fizz);
      if (fizz > config.fizz) bubbles.current?.burst(GLASS.cx, GLASS.innerBottom - 20, 20 * fizz);
    });
  const setLabel = (label: string) => update({ ...config, label: sanitizeLabel(label) });
  const setSize = (size: CaseSize) => update({ ...config, size });
  const setCases = (cases: number) => update({ ...config, cases: Math.max(1, Math.min(MAX_CASES, cases)) });

  useEffect(() => bubbles.current?.setFizz(config.fizz), [config.fizz]);

  // The 3D drink follows the recipe; it works out itself what to animate from the change.
  useEffect(() => {
    if (mode === '3d' && !still.current) scene.current?.setConfig(config, labelOf(config));
  }, [config, mode, scene, labelOf]);
  useEffect(() => {
    if (mode === '3d' && !still.current) scene.current?.setReduced(reduced);
  }, [reduced, mode, scene]);
  useEffect(() => syncBubbles.current(), [mode]);

  const colour = useMemo(() => tonicColour(config), [config]);
  const label = config.label.trim() || t.houseLabel;
  const botanicalLine = config.botanicals.length ? config.botanicals.map((b) => t.botanicalNames[b]).join(' · ') : t.bases[config.base];
  const code = tonicCode(config);
  const bottles = config.size * config.cases;
  const full = config.botanicals.length >= MAX_BOTANICALS;

  const prepare = () => {
    setTicket(true);
    setStatus(t.prepared(bottles));
  };
  const copyLink = useCallback(async () => setStatus((await copyCurrentLink()) ? t.copied : t.copyFailed), [t]);

  const artRefs = {
    veil: veilRef,
    surface: surfaceRef,
    meniscus: meniscusRef,
    ice: iceRef,
    botanical: (id: BotanicalId) => (el: SVGGElement | null) => {
      if (el) botRefs.current.set(id, el);
      else botRefs.current.delete(id);
    },
  };

  return (
    <section className="bev" id="brote-config" aria-labelledby={titleId}>
      <div className="lab-wrap bev__grid">
        <div className="bev__stage-col">
          <div ref={stageRef} className="lab-stage lab-stage--sticky bev__stage" data-play data-mode={mode} role="img" aria-label={t.describe(config)}>
            <TonicBack colour={colour} label={label} bottleLine={t.bottleLine} baseName={t.bases[config.base]} botanicalLine={config.botanicals.length ? botanicalLine : '—'} code={code} bodyRef={bodyRef} level={LEVEL0} />
            <canvas ref={canvasRef} className="bev__bubbles" aria-hidden="true" />
            <TonicFront colour={colour} selected={config.botanicals} refs={artRefs} level={LEVEL0} />
            <canvas ref={glRef} className="lab-stage__canvas" aria-hidden="true" />
          </div>
          <p className="lab-note bev__hint">{t.stageHint}</p>
        </div>

        <div className="bev__panel">
          <h2 id={titleId} className="lab-visually-hidden">
            {t.stage}
          </h2>

          <div className="lab-group lab-options" data-count={BASES.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.base}</span>
              <b>{t.bases[config.base]}</b>
            </p>
            <Segmented
              label={t.base}
              value={config.base}
              onChange={setBase}
              options={BASES.map((b) => ({
                value: b,
                label: (
                  <>
                    <i className="lab-dot" style={{ background: BASE_COLOR[b].hex }} />
                    {t.bases[b]}
                  </>
                ),
              }))}
            />
            <p className="bev__note">
              {t.baseNotes[config.base]} <span className="bev__price">{money(bottlePrice({ base: config.base, botanicals: [] }))} {t.perBottle}</span>
            </p>
          </div>

          <div className="lab-group" role="group" aria-labelledby={botsId}>
            <p className="lab-label" id={botsId}>
              <span>{t.botanicals}</span>
              <b>{t.count(config.botanicals.length)}</b>
            </p>
            <div className="bev__bots">
              {BOTANICALS.map((b) => {
                const pressed = config.botanicals.includes(b);
                const blocked = !pressed && full;
                return (
                  <Chip key={b} pressed={pressed} onToggle={() => toggle(b)} aria-disabled={blocked || undefined} className="shv-chip bev__bot">
                    <BotanicalIcon id={b} />
                    <span className="bev__bot-name">{t.botanicalNames[b]}</span>
                    <span className="bev__bot-price">+{money(BOTANICAL_PRICE)}</span>
                  </Chip>
                );
              })}
            </div>
            <p className="bev__note" aria-live="polite">
              {full ? t.botanicalFull : t.botanicalHint}
            </p>
          </div>

          <div className="bev__pair">
            <div className="lab-group lab-options" data-count={3}>
              <p className="lab-label" aria-hidden="true">
                <span>{t.sweet}</span>
              </p>
              <Segmented label={t.sweet} value={String(config.sweet) as `${Level}`} onChange={(v) => setSweet(Number(v) as Level)} options={SWEETNESS.map((s) => ({ value: String(s) as `${Level}`, label: t.sweets[s] }))} />
            </div>
            <div className="lab-group lab-options" data-count={3}>
              <p className="lab-label" aria-hidden="true">
                <span>{t.fizz}</span>
              </p>
              <Segmented label={t.fizz} value={String(config.fizz) as `${Level}`} onChange={(v) => setFizz(Number(v) as Level)} options={FIZZ.map((s) => ({ value: String(s) as `${Level}`, label: t.fizzes[s] }))} />
            </div>
          </div>

          <div className="lab-group">
            <Field label={t.label} hint={t.labelHint} optional={`${Array.from(config.label).length}/${LABEL_MAX}`}>
              {(p) => (
                <input
                  {...p}
                  className="shv-input"
                  type="text"
                  value={config.label}
                  maxLength={LABEL_MAX}
                  placeholder={t.labelPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setLabel(e.target.value)}
                />
              )}
            </Field>
          </div>

          <div className="lab-group bev__order">
            <p className="lab-label">
              <span>{t.order}</span>
            </p>
            <div className="lab-options" data-count={2}>
              <Segmented label={t.size} value={String(config.size) as `${CaseSize}`} onChange={(v) => setSize(Number(v) as CaseSize)} options={CASE_SIZES.map((s) => ({ value: String(s) as `${CaseSize}`, label: t.sizes[s] }))} />
            </div>
            <div className="bev__cases">
              <span className="bev__cases-label">{t.cases}</span>
              <Stepper value={config.cases} min={1} max={MAX_CASES} onChange={setCases} label={t.cases} fewer={t.fewer} more={t.more} />
              <span className="bev__per">
                {money(casePrice(config))} {t.perCase}
              </span>
            </div>
          </div>

          <div className="lab-total bev__total" data-play>
            <div>
              <p className="lab-label">
                <span>{t.total}</span>
              </p>
              <p className="lab-total__value">{money(orderTotal(config))}</p>
              <p className="lab-total__note">{t.priceNote}</p>
            </div>
            <div className="bev__code">
              <p className="lab-label">
                <span>{t.code}</span>
              </p>
              <p className="lab-ref">{code}</p>
            </div>
          </div>
          <div className="bev__actions">
            <Button onClick={prepare}>{t.prepare}</Button>
            <Button variant="ghost" onClick={copyLink}>
              {t.copy}
            </Button>
          </div>
          <p className="lab-note bev__status" role="status">
            {status}
          </p>

          {ticket ? (
            <div className="bev__ticket" data-play>
              <p className="bev__ticket-title">{t.ticket}</p>
              <dl>
                <div>
                  <dt>{t.code}</dt>
                  <dd>{code}</dd>
                </div>
                <div>
                  <dt>{t.base}</dt>
                  <dd>{t.bases[config.base]}</dd>
                </div>
                <div>
                  <dt>{t.botanicals}</dt>
                  <dd>{config.botanicals.length ? t.list(config.botanicals.map((b) => t.botanicalNames[b])) : '—'}</dd>
                </div>
                <div>
                  <dt>
                    {t.sweet} · {t.fizz}
                  </dt>
                  <dd>
                    {t.sweets[config.sweet]} · {t.fizzes[config.fizz]}
                  </dd>
                </div>
                <div>
                  <dt>{t.label}</dt>
                  <dd>{label}</dd>
                </div>
                <div>
                  <dt>{t.order}</dt>
                  <dd>
                    {config.cases} × {t.sizes[config.size]} = {bottles}
                  </dd>
                </div>
                <div>
                  <dt>{t.total}</dt>
                  <dd>{money(orderTotal(config))}</dd>
                </div>
              </dl>
              <p className="bev__ticket-note">{t.ticketNote}</p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
