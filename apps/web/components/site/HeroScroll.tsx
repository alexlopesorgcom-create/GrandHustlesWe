'use client';

import { useEffect } from 'react';
import { documentMotionReduced, onDocumentMotionChange } from '@shinovare/motion-engine';
import { hero, resetHero, setHero } from './hero-state';
import { loadCinema, whenIdle } from './cinema/gsap';

const smooth = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/**
 * Leaving the hero (GSAP ScrollTrigger, scrubbed by the scroll itself):
 *
 * - the hero falls behind the page, which slides over it: the street and the mark at 0.62 of the
 *   scroll's speed (the canvas and the mark's slot move together, so the mark stays in the lamp's
 *   light), the words a little faster (0.70), so they pass under the mark while they fade, never
 *   over it;
 * - the camera pushes into the night towards the mark and the street darkens from its edges, so the
 *   page arrives in the dark of the next section without a cut (hero-state.ts: zoom, fade);
 * - the mark turns away a little as the camera passes it (signature-scene.ts reads `exit`);
 * - the words dim as they leave.
 *
 * Nothing is pinned and the scroll is the browser's own. With reduced motion none of this runs,
 * and turning it on or off while the page is open applies at once.
 */
export function HeroScroll() {
  useEffect(() => {
    const frame = document.querySelector<HTMLElement>('.site-hero');
    const canvas = frame?.querySelector<HTMLElement>('canvas.site-night');
    const mark = frame?.querySelector<HTMLElement>('.site-hero__mark');
    const copy = frame?.querySelector<HTMLElement>('.site-hero__copy');
    const cue = frame?.querySelector<HTMLElement>('.site-hero__scroll');
    if (!frame || !canvas || !mark || !copy) return;
    let cancelled = false;
    let ctx: { revert(): void } | undefined;
    let started = false;

    const build = async () => {
      started = true;
      const { gsap } = await loadCinema();
      if (cancelled) return;
      ctx?.revert();
      ctx = undefined;
      if (Number.isNaN(hero.introAt)) setHero({ exit: 0, fade: 0, zoom: 1 });
      if (documentMotionReduced()) return;
      ctx = gsap.context(() => {
        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: frame,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              // The intro directs the camera while it runs (any scroll ends it first).
              if (!Number.isNaN(hero.introAt)) return;
              const p = self.progress;
              setHero({ exit: p, zoom: 1 + 0.22 * p * p, fade: 0.82 * smooth(0.08, 0.95, p) });
            },
          },
        });
        tl.fromTo([canvas, mark], { y: 0 }, { y: () => frame.offsetHeight * 0.38, duration: 1 }, 0);
        tl.fromTo(copy, { y: 0 }, { y: () => frame.offsetHeight * 0.3, duration: 1 }, 0);
        tl.fromTo(copy, { opacity: 1 }, { opacity: 0, duration: 0.38 }, 0.12);
        if (cue) tl.fromTo(cue, { opacity: 1 }, { opacity: 0, duration: 0.1 }, 0);
      }, frame);
    };

    // GSAP loads once the page is idle, or at the first scroll if that comes sooner.
    const onFirstScroll = () => {
      if (!started) void build();
    };
    window.addEventListener('scroll', onFirstScroll, { passive: true, once: true });
    const cancelIdle = whenIdle(() => {
      if (!started) void build();
    }, 2500);
    const offMotion = onDocumentMotionChange(() => {
      if (started) void build();
    });

    return () => {
      cancelled = true;
      cancelIdle();
      offMotion();
      window.removeEventListener('scroll', onFirstScroll);
      ctx?.revert();
      resetHero();
    };
  }, []);

  return null;
}
