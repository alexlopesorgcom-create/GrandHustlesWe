'use client';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { documentMotionReduced } from '@shinovare/motion-engine';
import type { Lang } from '@/lib/content/site';
import { BOTTLE_ASPECT, LINE, LINE_COPY, LINE_FLAVOURS, bottleSrc, wheelOffset } from '@/lib/lab/brote-line';
import { labTier, useMotionReduced } from '../client';
import type { Reel } from './reel/engine';
import './reel.css';

const N = LINE.length;
const BOTTLE_W = 480;

/**
 * La línea Brote: five house tonics on a turntable. Swipe, tap a flavour or use the arrows: the
 * next bottle rides the wheel into the light and its own liquid bursts behind it, its ingredients
 * flying out, hanging and drifting down. The bottles are images (the first one is the page's
 * first paint); the liquid and the ingredients are drawn in one WebGL2 canvas over them once it
 * has loaded. Fictional products, like Brote itself.
 */
export function BroteReel({ lang }: { lang: Lang }) {
  const t = LINE_COPY[lang];
  const [index, setIndex] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const reel = useRef<Reel | null>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const reduced = useMotionReduced();
  const titleId = useId();
  const hintId = useId();

  useEffect(() => {
    let cancelled = false;
    let r: Reel | undefined;
    void import('./reel/engine').then(({ createReel }) => {
      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (cancelled || !stage || !canvas) return;
      r = createReel({
        stage,
        canvas,
        bottles: imgs.current.filter((img): img is HTMLImageElement => !!img),
        flavours: LINE.map((id) => LINE_FLAVOURS[id]),
        words: LINE.map((id) => LINE_COPY[lang].words[id]),
        index: indexRef.current,
        tier: labTier(),
        reduced: documentMotionReduced(),
        onIndex: setIndex,
      });
      reel.current = r;
    });
    return () => {
      cancelled = true;
      r?.dispose();
      reel.current = null;
    };
  }, [lang]);
  useEffect(() => reel.current?.setReduced(reduced), [reduced]);

  // Before the engine has loaded, the controls still change the flavour (the poster follows).
  const go = (i: number) => (reel.current ? reel.current.go(i) : setIndex(i));
  const step = (d: number) => (reel.current ? reel.current.step(d) : setIndex((index + d + N) % N));

  const id = LINE[index]!;
  const f = LINE_FLAVOURS[id];
  const prev = LINE[(index + N - 1) % N]!;
  const next = LINE[(index + 1) % N]!;
  const style = { '--reel-stage': f.stage, '--reel-body': f.splash.body, '--reel-light': f.splash.light } as CSSProperties;

  return (
    <section className="reel lab-wrap" aria-labelledby={titleId} style={style}>
      <div
        ref={stageRef}
        className="lab-stage reel__stage"
        role="region"
        aria-roledescription={t.carousel}
        aria-label={t.stage}
        aria-describedby={hintId}
        tabIndex={0}
      >
        <p className="reel__word" aria-hidden="true">
          {t.words[id]}
        </p>
        <ul className="reel__wheel">
          {LINE.map((line, i) => {
            const off = Math.round(wheelOffset(i, index, N));
            return (
              <li key={line} className="reel__slide" role="group" aria-roledescription={t.slide} aria-label={`${i + 1} / ${N}`} aria-hidden={i !== index}>
                <img
                  ref={(el) => {
                    imgs.current[i] = el;
                  }}
                  className="reel__bottle"
                  data-o={off}
                  src={bottleSrc(line)}
                  srcSet={`${bottleSrc(line, 300)} 300w, ${bottleSrc(line)} ${BOTTLE_W}w`}
                  sizes="(max-width: 699px) 40vw, 15vw"
                  width={BOTTLE_W}
                  height={Math.round(BOTTLE_W / BOTTLE_ASPECT)}
                  alt={t.bottle(t.names[line])}
                  fetchPriority={i === 0 ? 'high' : 'low'}
                  decoding="async"
                  draggable={false}
                />
              </li>
            );
          })}
        </ul>
        <canvas ref={canvasRef} className="reel__gl" aria-hidden="true" />
        <div className="reel__shade" aria-hidden="true" />

        <div className="reel__ui">
          <div className="reel__head">
            <h2 id={titleId} className="reel__title">
              {t.title}
            </h2>
            <p className="reel__count" aria-hidden="true">
              {t.count(index + 1, N)}
            </p>
            <p id={hintId} className="reel__hint">
              {t.hint}
            </p>
          </div>

          <div className="reel__foot">
            <div className="reel__info" key={id}>
              <p className="reel__name">{t.names[id]}</p>
              <p className="reel__note">{t.notes[id]}</p>
              <p className="reel__made">
                <span>{t.made}</span> {f.ingredients.map((k) => t.ingredients[k]).join(' · ')}
              </p>
            </div>
            <div className="reel__controls" data-reel-ui>
              <button type="button" className="reel__arrow" onClick={() => step(-1)} aria-label={t.prev(t.names[prev])}>
                <span aria-hidden="true">←</span>
              </button>
              <button type="button" className="reel__arrow" onClick={() => step(1)} aria-label={t.next(t.names[next])}>
                <span aria-hidden="true">→</span>
              </button>
              <a className="shv-btn reel__build" data-variant="primary" data-size="m" href="#brote-config">
                <span className="shv-btn__face">{t.build} ↓</span>
              </a>
            </div>
          </div>

          <div className="reel__picks" role="group" aria-label={t.pick} data-reel-ui>
            {LINE.map((line, i) => (
              <button
                key={line}
                type="button"
                className="reel__pick"
                aria-pressed={i === index}
                onClick={() => go(i)}
                style={{ '--dot': LINE_FLAVOURS[line].splash.body } as CSSProperties}
              >
                <span className="reel__dot" aria-hidden="true" />
                <span className="reel__pick-name">{t.names[line]}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="shv-visually-hidden" aria-live="polite">
          {t.announce(t.names[id], index + 1, N)}
        </p>
      </div>
    </section>
  );
}
