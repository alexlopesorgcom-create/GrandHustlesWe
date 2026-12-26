'use client';

import { useEffect, useRef, useState } from 'react';
import { StatusBadge } from '@shinovare/design-system/react';
import { documentMotionReduced, getPerformanceTier, onDocumentMotionChange, smoothstep } from '@shinovare/motion-engine';
import type { Division, Lang, TheatreCopy } from '@/lib/content/site';
import type { Theatre } from './theatre/theatre-scene';
import { loadCinema, whenIdle } from './cinema/gsap';

/**
 * 03 — the division theatre. One act per division: its number, name, line, what the scene shows,
 * its real status and a link to its demo below.
 *
 * - First paint and no JavaScript: a grid of the acts. Reduced motion and modest devices (tier
 *   `low`): the same grid, each act with a still of its scene rendered from the same 3D
 *   (scripts/render-theatre.mjs). The stills are only requested there: where the film runs they
 *   would never be seen.
 * - Elsewhere the acts become a scroll-driven film: a sticky stage behind them where one camera
 *   travels the gallery (theatre/theatre-scene.ts), loaded when the section comes near. The stage's
 *   loop stops off screen; the scroll is never held.
 * - The text of each act comes and goes with its act (GSAP ScrollTrigger, scrubbed, no pin).
 */
export function DivisionTheatre({ divisions, lang, copy, demoId }: { divisions: Division[]; lang: Lang; copy: TheatreCopy; demoId: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [stills, setStills] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const list = listRef.current;
    if (!root || !canvas || !list) return;
    let cancelled = false;
    let theatre: Theatre | null = null;
    let io: IntersectionObserver | null = null;
    let cards: { revert(): void } | null = null;
    let cancelIdle = () => undefined as void;
    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    // The act in front of the camera: 0 when the first act's middle is at the middle of the screen.
    const progress = () => {
      const first = list.firstElementChild as HTMLElement | null;
      if (!first) return 0;
      const r = first.getBoundingClientRect();
      return (window.innerHeight / 2 - r.top) / (r.height || 1) - 0.5;
    };

    const stop = () => {
      io?.disconnect();
      io = null;
      cancelIdle();
      cards?.revert();
      cards = null;
      theatre?.dispose();
      theatre = null;
      root.removeEventListener('pointermove', onMove);
      delete root.dataset.theatre;
      delete root.dataset.ready;
    };

    const start = () => {
      const tier = getPerformanceTier();
      if (documentMotionReduced() || tier === 'low' || typeof WebGL2RenderingContext === 'undefined') {
        setStills(true);
        return;
      }
      setStills(false);
      root.dataset.theatre = 'live';
      root.addEventListener('pointermove', onMove, { passive: true });
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          io?.disconnect();
          io = null;
          import('./theatre/theatre-scene')
            .then(({ createTheatre }) =>
              createTheatre(canvas, {
                tier,
                lang,
                order: divisions.map((d) => d.id),
                progress,
                pointer: () => pointer,
                onReady: () => {
                  root.dataset.ready = '';
                },
              }),
            )
            .then((t) => {
              if (cancelled || root.dataset.theatre !== 'live') t.dispose();
              else theatre = t;
            })
            .catch(() => {
              // No 3D after all (the GPU refused it): the acts go back to the grid of stills.
              if (cancelled) return;
              stop();
              setStills(true);
            });
        },
        { rootMargin: '150% 0px' },
      );
      io.observe(root);
      cancelIdle = whenIdle(() => {
        void loadCinema().then(({ gsap, ScrollTrigger }) => {
          if (cancelled || root.dataset.theatre !== 'live') return;
          cards = gsap.context(() => {
            // A wave of light crosses the stage while the camera travels from one act to the next:
            // the same stretch of the scroll and the same curve as the camera (theatre-scene.ts,
            // smooth(0.18, 0.82) of the way between two acts). While an act holds, and before the
            // first or after the last, it waits off the stage. Transform and opacity only, written
            // when the scroll moves; the CSS draws it only while the theatre is live.
            const wave = root.querySelector<HTMLElement>('.site-theatre__wave');
            if (wave) {
              const last = divisions.length - 1;
              const place = () => {
                const p = progress();
                const i = Math.floor(p);
                const g = i < 0 || i >= last ? 0 : smoothstep(0.18, 0.82, p - i);
                wave.style.opacity = Math.sin(Math.PI * g).toFixed(3);
                wave.style.transform = `translate3d(${(-140 + 420 * g).toFixed(1)}%, 0, 0) skewX(-14deg)`;
              };
              ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onUpdate: place, onRefresh: place });
              place();
            }
            for (const li of list.querySelectorAll<HTMLElement>('.site-act')) {
              const card = li.querySelector('.site-act__card');
              if (!card) continue;
              gsap
                .timeline({ scrollTrigger: { trigger: li, start: 'top bottom', end: 'bottom top', scrub: true } })
                .fromTo(card, { opacity: 0, y: 70 }, { opacity: 1, y: 0, duration: 0.38, ease: 'shv.glide' })
                .to(card, { opacity: 1, duration: 0.24 })
                .to(card, { opacity: 0, y: -70, duration: 0.38, ease: 'shv.exit' });
            }
            // Reverting the context kills the trigger; the wave's inline place goes with it.
            return () => {
              wave?.style.removeProperty('opacity');
              wave?.style.removeProperty('transform');
            };
          }, root);
        });
      }, 3000);
    };

    start();
    const off = onDocumentMotionChange(() => {
      stop();
      start();
    });
    return () => {
      cancelled = true;
      off();
      stop();
    };
  }, [divisions, lang]);

  return (
    <div ref={rootRef} className="site-theatre">
      <div className="site-theatre__stage" aria-hidden="true">
        <canvas ref={canvasRef} className="site-theatre__canvas" />
        <span className="site-theatre__wave" aria-hidden="true" />
      </div>
      <ol ref={listRef} className="site-wrap site-theatre__acts">
        {divisions.map((d, i) => (
          <li key={d.id} className="site-act">
            <div className="site-act__still" aria-hidden="true">
              {stills ? (
                <img
                  src={`/images/theatre/${d.id}-600.webp`}
                  srcSet={`/images/theatre/${d.id}-600.webp 600w, /images/theatre/${d.id}-1200.webp 1200w`}
                  sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 31vw"
                  width={1200}
                  height={900}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ) : null}
            </div>
            <div className="site-act__card">
              <p className="site-act__num">
                <span>{String(i + 1).padStart(2, '0')}</span> {copy.of}
              </p>
              <h3 className="site-act__name">{d.name}</h3>
              <p className="site-act__identity">{d.identity}</p>
              <p className="site-act__scene">{copy.scenes[d.id]}</p>
              <div className="site-act__foot">
                <StatusBadge status={d.status} lang={lang} />
                <a className="site-act__demo" href={`#${demoId}`} onClick={() => window.dispatchEvent(new CustomEvent('shv:division', { detail: d.id }))}>
                  {copy.demo}
                  <span className="shv-visually-hidden">: {d.name}</span>
                  <span aria-hidden="true"> →</span>
                </a>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
