'use client';

import { useEffect, useRef, useState } from 'react';
import { StatusBadge } from '@shinovare/design-system/react';
import { documentMotionReduced, getPerformanceTier, onDocumentMotionChange } from '@shinovare/motion-engine';
import type { FlowCopy, Lang } from '@/lib/content/site';
import type { Flow } from './flow/flow-scene';
import { loadCinema, whenIdle } from './cinema/gsap';
import { Emph } from './Emph';

/**
 * One order, start to finish: table 4 taps its tag, orders, pays (a simulation), the kitchen gets
 * it, the ticket prints and the day's sales go up. The seven steps are real text, each with what
 * exists today.
 *
 * - First paint, no JavaScript, reduced motion and modest devices (tier `low`): the steps as a list,
 *   each with a still of its shot rendered from the same 3D (scripts/render-theatre.mjs --flow),
 *   requested only there.
 * - Elsewhere, one continuous shot on a sticky stage behind the steps (flow/flow-scene.ts), loaded
 *   when the section comes near: the scroll moves the camera and runs the scene, forwards and
 *   backwards. The scroll is never held; the loop stops off screen.
 */
export function OrderFlow({ lang, copy }: { lang: Lang; copy: FlowCopy }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const ticksRef = useRef<HTMLOListElement>(null);
  const [stills, setStills] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const list = listRef.current;
    const ticks = ticksRef.current;
    if (!root || !canvas || !list || !ticks) return;
    let cancelled = false;
    let flow: Flow | null = null;
    let io: IntersectionObserver | null = null;
    let anims: { revert(): void } | null = null;
    let cancelIdle = () => undefined as void;
    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    // The step in front of the camera: 0 when the first step's middle is at the middle of the screen.
    const progress = () => {
      const first = list.firstElementChild as HTMLElement | null;
      if (!first) return -1;
      const r = first.getBoundingClientRect();
      return (window.innerHeight / 2 - r.top) / (r.height || 1) - 0.5;
    };

    const stop = () => {
      io?.disconnect();
      io = null;
      cancelIdle();
      anims?.revert();
      anims = null;
      flow?.dispose();
      flow = null;
      root.removeEventListener('pointermove', onMove);
      delete root.dataset.flow;
      delete root.dataset.ready;
    };

    const start = () => {
      const tier = getPerformanceTier();
      if (documentMotionReduced() || tier === 'low' || typeof WebGL2RenderingContext === 'undefined') {
        setStills(true);
        return;
      }
      setStills(false);
      root.dataset.flow = 'live';
      root.addEventListener('pointermove', onMove, { passive: true });
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          io?.disconnect();
          io = null;
          import('./flow/flow-scene')
            .then(({ createFlow }) =>
              createFlow(canvas, {
                tier,
                lang,
                progress,
                pointer: () => pointer,
                onReady: () => {
                  root.dataset.ready = '';
                },
              }),
            )
            .then((f) => {
              if (cancelled || root.dataset.flow !== 'live') f.dispose();
              else flow = f;
            })
            .catch(() => {
              // No 3D after all (the GPU refused it): the steps go back to their stills.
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
          if (cancelled || root.dataset.flow !== 'live') return;
          const marks = [...ticks.children];
          anims = gsap.context(() => {
            [...list.querySelectorAll<HTMLElement>('.site-step')].forEach((li, i) => {
              const card = li.querySelector('.site-step__card');
              if (card) {
                gsap
                  .timeline({ scrollTrigger: { trigger: li, start: 'top bottom', end: 'bottom top', scrub: true } })
                  .fromTo(card, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.38, ease: 'shv.glide' })
                  .to(card, { opacity: 1, duration: 0.24 })
                  .to(card, { opacity: 0, y: -60, duration: 0.38, ease: 'shv.exit' });
              }
              const mark = marks[i];
              if (mark) ScrollTrigger.create({ trigger: li, start: 'top center', end: 'bottom center', toggleClass: { targets: mark, className: 'is-on' } });
            });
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
  }, [lang]);

  return (
    <div ref={rootRef} className="site-flow">
      <div className="site-wrap site-flow__head" data-reveal>
        <p className="site-flow__eyebrow">{copy.eyebrow}</p>
        <h3 className="site-flow__title">
          <Emph text={copy.title} />
        </h3>
        <p className="site-flow__lede">{copy.lede}</p>
      </div>
      <div className="site-flow__film">
        <div className="site-flow__stage" aria-hidden="true">
          <canvas ref={canvasRef} className="site-flow__canvas" />
          <p className="site-flow__badge">{copy.badge}</p>
          <ol ref={ticksRef} className="site-flow__ticks">
            {copy.steps.map((s) => (
              <li key={s.title} />
            ))}
          </ol>
        </div>
        <ol ref={listRef} className="site-wrap site-flow__steps">
          {copy.steps.map((s, i) => (
            <li key={s.title} className="site-step">
              <div className="site-step__still" aria-hidden="true">
                {stills ? (
                  <img
                    src={`/images/flow/step-${i + 1}-600.webp`}
                    srcSet={`/images/flow/step-${i + 1}-600.webp 600w, /images/flow/step-${i + 1}-1200.webp 1200w`}
                    sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 31vw"
                    width={1200}
                    height={900}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : null}
              </div>
              <div className="site-step__card">
                <p className="site-step__num">
                  <span>{String(i + 1).padStart(2, '0')}</span> {copy.of}
                </p>
                <h4 className="site-step__title">{s.title}</h4>
                <p className="site-step__body">{s.body}</p>
                <div className="site-step__foot">
                  <StatusBadge status={s.status} lang={lang} />
                  <p className="site-step__note">{s.note}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="site-wrap site-flow__foot">
        <a className="shv-btn" data-variant="secondary" data-size="m" href={copy.labHref}>
          <span className="shv-btn__face">{copy.lab} →</span>
        </a>
      </div>
    </div>
  );
}
