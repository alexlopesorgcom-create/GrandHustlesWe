'use client';

import { useCallback, useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Button, Segmented, formatMoney } from '@shinovare/design-system/react';
import { Spring, type SpringConfig } from '@shinovare/motion-engine';
import type { Lang } from '@/lib/content/site';
import {
  COLOUR_HEX,
  DEFAULT_LOOK,
  FASHION_COPY,
  GARMENT,
  GARMENTS,
  LAYERS,
  accentsOf,
  isCompatible,
  lookCode,
  lookPrice,
  lookQuery,
  parseLook,
  pieceWith,
  randomLook,
  type ColourId,
  type GarmentId,
  type LayerId,
  type Look,
  type Piece,
} from '@/lib/lab/fashion';
import { replaceQuery, useMotionReduced } from '../client';
import { copyCurrentLink } from '../useLabScene';
import { Garment } from './Garments';
import './fashion.css';

/** One step along a row: quick, with almost no overshoot. */
const STEP: SpringConfig = { stiffness: 320, damping: 32, mass: 1 };
/** A random look: the row spins a turn and settles like a reel. */
const SPIN: SpringConfig = { stiffness: 70, damping: 13, mass: 1 };
/** Distance between pieces on a row, in widths of a piece. */
const GAP = 1.18;

type Copy = (typeof FASHION_COPY)[Lang];

const wrap = (i: number, n: number) => ((i % n) + n) % n;
/** Where piece i sits relative to the row's position, in steps, centred on zero. */
function relative(i: number, pos: number, n: number) {
  let r = wrap(i - pos, n);
  if (r >= n / 2) r -= n;
  return r;
}
function placement(i: number, pos: number, n: number) {
  const r = relative(i, pos, n);
  const a = Math.abs(r);
  const scale = 1 - 0.36 * Math.min(a, 1);
  const opacity = a <= 1 ? 1 - 0.52 * a : Math.max(0, 0.48 * (1.5 - a) * 2);
  return { r, a, transform: `translateX(${(r * GAP * 100).toFixed(2)}%) scale(${scale.toFixed(4)})`, opacity: opacity.toFixed(3), z: String(Math.round(10 - a * 4)) };
}

function LookRow({
  layer,
  number,
  piece,
  active,
  spin,
  instant,
  reduced,
  t,
  money,
  onPick,
  onActivate,
}: {
  layer: LayerId;
  number: number;
  piece: Piece;
  active: boolean;
  spin: number;
  instant: { current: boolean };
  reduced: boolean;
  t: Copy;
  money: (cents: number) => string;
  onPick: (layer: LayerId, garment: GarmentId) => void;
  onActivate: (layer: LayerId) => void;
}) {
  const garments = GARMENTS[layer] as readonly GarmentId[];
  const n = garments.length;
  const index = garments.indexOf(piece.garment);
  // The position drawn on the server and at hydration; afterwards the row writes its own transforms.
  const [initial] = useState(index);
  const spring = useRef<Spring | null>(null);
  spring.current ??= new Spring(initial, STEP);
  const tuned = useRef<SpringConfig>(STEP);
  const items = useRef<Array<HTMLDivElement | null>>([]);
  const raf = useRef(0);
  const lastSpin = useRef(spin);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const drag = useRef<{ id: number; x0: number; y0: number; pos0: number; step: number; moved: boolean; vx: number; lastX: number; lastT: number } | null>(null);
  const justDragged = useRef(false);

  const draw = useCallback(
    (pos: number) => {
      items.current.forEach((el, i) => {
        if (!el) return;
        const p = placement(i, pos, n);
        el.style.transform = p.transform;
        el.style.opacity = p.opacity;
        el.style.zIndex = p.z;
        if (p.a > 0.5 && p.a < 1.4) el.dataset.side = '';
        else delete el.dataset.side;
      });
    },
    [n],
  );

  const wake = useCallback(() => {
    if (raf.current) return;
    let last = performance.now();
    const tick = (now: number) => {
      const s = spring.current!;
      const done = s.step(Math.min(0.05, (now - last) / 1000));
      last = now;
      draw(s.value);
      raf.current = done ? 0 : requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [draw]);

  /** Swaps the spring's character without losing where it is or how fast it moves. */
  const tune = (cfg: SpringConfig) => {
    if (tuned.current === cfg) return;
    const old = spring.current!;
    const next = new Spring(old.value, cfg);
    next.velocity = old.velocity;
    next.target = old.target;
    spring.current = next;
    tuned.current = cfg;
  };

  const goTo = useCallback(
    (target: number, cfg: SpringConfig = STEP) => {
      tune(cfg);
      const s = spring.current!;
      if (reducedRef.current || instant.current) {
        s.jump(target);
        draw(target);
        return;
      }
      s.set(target);
      wake();
    },
    [draw, wake],
  );

  // The look changed from outside (panel, link, random look): move to its piece by the shortest way,
  // or spin a turn first for a random look.
  useEffect(() => {
    if (drag.current?.moved) return;
    const s = spring.current!;
    const base = Math.round(s.target);
    let d = wrap(index - base, n);
    if (d > n / 2) d -= n;
    if (spin !== lastSpin.current) {
      lastSpin.current = spin;
      if (reducedRef.current || instant.current) return goTo(base + d);
      // Forward, a full turn plus the way to the new piece; rows start one after the other.
      const target = base + wrap(index - base, n) + n;
      const timer = window.setTimeout(() => goTo(target, SPIN), number * 70);
      return () => window.clearTimeout(timer);
    }
    if (base + d !== s.target) goTo(base + d);
  }, [index, spin, n, number, goTo, instant]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const step = (dir: 1 | -1) => {
    const target = Math.round(spring.current!.target) + dir;
    goTo(target);
    onActivate(layer);
    onPick(layer, garments[wrap(target, n)]!);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const item = e.currentTarget.querySelector<HTMLElement>('.trazo-item');
    const width = item?.offsetWidth || 100;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, pos0: spring.current!.value, step: width * GAP, moved: false, vx: 0, lastX: e.clientX, lastT: e.timeStamp };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      if (Math.abs(dx) < 8) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    // Smoothed velocity, in pixels per second.
    d.vx = d.vx * 0.6 + ((e.clientX - d.lastX) / dt) * 1000 * 0.4;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    const pos = d.pos0 - dx / d.step;
    spring.current!.jump(pos);
    draw(pos);
  };
  const release = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 0);
    const s = spring.current!;
    const v = -d.vx / d.step;
    const start = Math.round(d.pos0);
    // A flick carries on a little; a drag lands where it was let go. Never more than two pieces at once.
    const target = Math.max(start - 2, Math.min(start + 2, Math.round(s.value + v * 0.14)));
    tune(STEP);
    spring.current!.velocity = reducedRef.current ? 0 : Math.max(-12, Math.min(12, v));
    goTo(target);
    onActivate(layer);
    onPick(layer, garments[wrap(target, n)]!);
  };
  const onClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (justDragged.current) return;
    const el = (e.target as Element).closest<HTMLElement>('.trazo-item');
    const i = el ? Number(el.dataset.i) : -1;
    if (i >= 0) {
      const r = relative(i, spring.current!.target, n);
      if (Math.abs(r) > 0.5 && Math.abs(r) < 1.5) {
        const target = Math.round(spring.current!.target + r);
        goTo(target);
        onPick(layer, garments[wrap(target, n)]!);
      }
    }
    onActivate(layer);
  };

  const name = t.garments[piece.garment];
  const colourName = piece.colour ? t.colours[piece.colour] : null;
  return (
    <div className="trazo-row" role="group" aria-label={t.layers[layer]} data-active={active || undefined}>
      <p className="trazo-row__label">
        <span className="trazo-row__layer">
          <i aria-hidden="true">{String(number + 1).padStart(2, '0')}</i> {t.layers[layer]}
        </span>
        <span className="trazo-row__piece">
          {name}
          {colourName ? (
            <>
              {' · '}
              {colourName} <b>{money(GARMENT[piece.garment].price)}</b>
            </>
          ) : null}
        </span>
      </p>
      <div className="trazo-row__body">
        <button type="button" className="trazo-row__arrow" aria-label={t.previous(t.layers[layer])} onClick={() => step(-1)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M10 3 L5 8 L10 13" />
          </svg>
        </button>
        <div className="trazo-row__track" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={release} onPointerCancel={release} onClick={onClick}>
          {garments.map((g, i) => {
            const p = placement(i, initial, n);
            return (
              <div
                key={g}
                ref={(el) => {
                  items.current[i] = el;
                }}
                className="trazo-item"
                data-i={i}
                data-side={p.a > 0.5 && p.a < 1.4 ? '' : undefined}
                style={{ transform: p.transform, opacity: p.opacity, zIndex: p.z }}
              >
                <Garment id={g} colour={pieceWith(g, piece.colour).colour} />
              </div>
            );
          })}
        </div>
        <button type="button" className="trazo-row__arrow" aria-label={t.next(t.layers[layer])} onClick={() => step(1)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M6 3 L11 8 L6 13" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function Scissors() {
  return (
    <svg className="trazo__scissors" viewBox="0 0 20 12" aria-hidden="true">
      <circle cx="3.4" cy="2.8" r="2.3" />
      <circle cx="3.4" cy="9.2" r="2.3" />
      <path d="M5.4 4 L19 9.6 M5.4 8 L19 2.4" />
    </svg>
  );
}

/**
 * Trazo · build the look. Four rows on pattern paper, one per layer; each row turns like a reel
 * (drag, swipe, arrows or a click on the piece beside it). Garments are vector flats, so a colour
 * is a CSS transition, not a new photo. A random look spins every row and only pairs compatible
 * colours. The look lives in the link.
 */
export function FashionExperience({ lang }: { lang: Lang }) {
  const t = FASHION_COPY[lang];
  const locale = lang === 'es' ? 'es-US' : 'en-US';
  const money = useCallback((cents: number) => formatMoney(cents, 'USD', locale), [locale]);
  const reduced = useMotionReduced();
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [active, setActive] = useState<LayerId>('outer');
  const [spin, setSpin] = useState(0);
  const [status, setStatus] = useState('');
  const titleId = useId();
  const boardRef = useRef<HTMLDivElement>(null);
  const instant = useRef(false);
  const lookRef = useRef(look);
  lookRef.current = look;

  // A shared link opens its look in place, without spinning or fading towards it.
  useEffect(() => {
    const parsed = parseLook(new URLSearchParams(location.search));
    if (lookCode(parsed) === lookCode(DEFAULT_LOOK)) return;
    const board = boardRef.current;
    instant.current = true;
    if (board) board.dataset.instant = '';
    setLook(parsed);
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        instant.current = false;
        if (board) delete board.dataset.instant;
      });
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const commit = (next: Look) => {
    setLook(next);
    replaceQuery([...LAYERS], new URLSearchParams(lookQuery(next)));
  };

  const pick = useCallback(
    (layer: LayerId, garment: GarmentId) => {
      const current = lookRef.current;
      if (current[layer].garment === garment) return;
      const next = { ...current, [layer]: pieceWith(garment, current[layer].colour) };
      lookRef.current = next;
      setLook(next);
      replaceQuery([...LAYERS], new URLSearchParams(lookQuery(next)));
      const p = next[layer];
      setStatus(`${t.layers[layer]}: ${p.colour ? `${t.piece(p.garment, p.colour)}, ${money(GARMENT[p.garment].price)}` : t.garments[p.garment]}.`);
    },
    [t, money],
  );

  const setColour = (colour: ColourId) => commit({ ...look, [active]: { garment: look[active].garment, colour } });

  const shuffle = () => {
    const next = randomLook(Math.random, look);
    commit(next);
    setSpin((s) => s + 1);
    setStatus(t.randomDone(t.summary(next)));
  };

  const copyLink = async () => setStatus((await copyCurrentLink()) ? t.copied : t.copyFailed);

  const piece = look[active];
  const colours = GARMENT[piece.garment].colours;
  const accents = accentsOf(look);
  const compatible = isCompatible(look);

  return (
    <section className="trazo" aria-labelledby={titleId}>
      <div className="lab-wrap trazo__grid">
        <div ref={boardRef} className="lab-stage trazo__board" data-play role="group" aria-label={t.board}>
          <div className="trazo__head">
            <span className="trazo__woven" aria-hidden="true">
              TRAZO
            </span>
            <p className="trazo__code">
              <span className="lab-visually-hidden">{t.code}: </span>
              {lookCode(look)}
            </p>
            <Button variant="ghost" size="s" className="shv-btn trazo__random" onClick={shuffle}>
              <svg viewBox="0 0 20 20" aria-hidden="true" className="trazo__dice">
                <path d="M2 6 H6 Q9 6 11 10 Q13 14 16 14 H18 M15 11.5 L18 14 L15 16.5 M2 14 H6 Q7.6 14 8.6 12.6 M11.4 7.4 Q12.4 6 14 6 H18 M15 3.5 L18 6 L15 8.5" />
              </svg>
              {t.random}
            </Button>
          </div>
          {LAYERS.map((l, i) => (
            <div key={l} className="trazo__cut">
              {i > 0 ? <Scissors /> : null}
              <LookRow layer={l} number={i} piece={look[l]} active={active === l} spin={spin} instant={instant} reduced={reduced} t={t} money={money} onPick={pick} onActivate={setActive} />
            </div>
          ))}
          <p className="trazo__hint">
            <span className="trazo__hint-fine">{t.boardHint}</span>
            <span className="trazo__hint-touch">{t.swipeHint}</span>
          </p>
        </div>

        <div className="trazo__dock">
          <div className="lab-group lab-options trazo__layers" data-count={4}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.edit}</span>
              <b>{t.layers[active]}</b>
            </p>
            <Segmented label={t.edit} value={active} onChange={setActive} options={LAYERS.map((l) => ({ value: l, label: t.short[l] }))} />
          </div>
          <div className="lab-group trazo__colours">
            <p className="lab-label" aria-hidden="true">
              <span>{t.colour}</span>
              <b>{piece.colour ? t.colours[piece.colour] : '—'}</b>
            </p>
            {colours.length && piece.colour ? (
              <div className="trazo__swatches" data-count={colours.length}>
                <Segmented
                  label={`${t.colour} · ${t.garments[piece.garment]}`}
                  value={piece.colour}
                  onChange={setColour}
                  options={colours.map((c) => ({
                    value: c,
                    label: (
                      <>
                        <i className="trazo__swatch" style={{ background: COLOUR_HEX[c] }} />
                        <span className="lab-visually-hidden">{t.colours[c]}</span>
                      </>
                    ),
                  }))}
                />
              </div>
            ) : (
              <p className="lab-note">{t.noColour}</p>
            )}
          </div>
        </div>

        <div className="trazo__panel">
          <h2 id={titleId} className="trazo__title">
            {t.look}
          </h2>
          <dl className="trazo__summary">
            {LAYERS.map((l) => {
              const p = look[l];
              return (
                <div key={l} data-active={active === l || undefined}>
                  <dt>{t.layers[l]}</dt>
                  <dd>
                    <span className="trazo__summary-piece">
                      {p.colour ? <i className="trazo__summary-dot" style={{ background: COLOUR_HEX[p.colour] }} aria-hidden="true" /> : null}
                      {p.colour ? `${t.garments[p.garment]} · ${t.colours[p.colour]}` : t.garments[p.garment]}
                    </span>
                    <span className="trazo__summary-price">{p.colour ? money(GARMENT[p.garment].price) : '—'}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="trazo__advice" data-ok={compatible || undefined} aria-live="polite">
            <span aria-hidden="true" className="trazo__advice-mark" />
            {compatible ? t.compatible : t.advice(t.colours[accents[0]!], t.colours[accents[1]!])}
          </p>
          <div className="lab-total trazo__total" data-play>
            <div>
              <p className="lab-label">
                <span>{t.total}</span>
              </p>
              <p className="lab-total__value">{money(lookPrice(look))}</p>
              <p className="lab-total__note">{t.priceNote}</p>
            </div>
          </div>
          <div className="trazo__actions">
            <Button onClick={copyLink}>{t.copy}</Button>
          </div>
          <p className="lab-note trazo__status" role="status">
            {status}
          </p>
        </div>
      </div>
    </section>
  );
}
