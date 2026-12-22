'use client';

import { useEffect } from 'react';
import { documentMotionReduced, onReducedMotionChange, revealOnView } from '@shinovare/motion-engine';

/**
 * The page's motion switchboard. CSS does every animation; this island only decides *when*:
 *
 * - `[data-reveal]` elements get `data-inview` once they enter the viewport (content is never
 *   hidden without JavaScript or with reduced motion: see base.css and site.css);
 * - `[data-play]` regions get `data-playing` while they are on screen, and CSS pauses every
 *   animation inside a region that is not: nothing animates off screen;
 * - while the hero is on screen, its headline catches the light where the pointer is (`--sheen` on
 *   the headline only, so a pointer move restyles one element, not the whole document), and the
 *   2D mark turns when tapped;
 * - without a stored choice, a change of the operating-system setting updates `html[data-motion]`;
 * - the sections below the hero, left unlaid while the page loads (`data-cv`, site.css), are laid
 *   out one per idle moment once it has loaded; an in-page link clicked before then lays out the
 *   rest first, so the jump lands where its section really is.
 */
export function Reveal() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    cleanups.push(revealOnView(document.querySelectorAll('[data-reveal]'), { rootMargin: '0px 0px -8% 0px' }));

    const regions = document.querySelectorAll('[data-play]');
    if (regions.length) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) e.target.setAttribute('data-playing', '');
            else e.target.removeAttribute('data-playing');
          }
        },
        { rootMargin: '10% 0px' },
      );
      for (const r of regions) io.observe(r);
      cleanups.push(() => io.disconnect());
    }

    // OS setting changed while the page is open: follow it unless the visitor chose in the footer.
    cleanups.push(
      onReducedMotionChange((reduced) => {
        let stored: string | null = null;
        try {
          stored = localStorage.getItem('shv:motion');
        } catch {
          /* private mode */
        }
        if (stored !== 'reduced' && stored !== 'full') document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
      }),
    );

    const title = document.querySelector<HTMLElement>('.site-hero__title');
    if (title && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      // Off screen the light stays put: `--sheen` eases over 900 ms, and each of those frames would
      // repaint a headline nobody sees.
      const region = title.closest('[data-play]');
      const onScreen = () => !region || region.hasAttribute('data-playing');
      let raf = 0;
      let x = 0.5;
      // The light first crosses the headline on its own (CSS `hero-sheen`); the pointer takes over
      // once that pass ends, so the two never fight over `--sheen`.
      let ready = !title.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === 'hero-sheen');
      const apply = () => {
        raf = 0;
        if (!ready || documentMotionReduced()) return;
        title.style.setProperty('--sheen', `${Math.round(28 + x * 44)}%`);
      };
      const onMove = (e: PointerEvent) => {
        if (!onScreen()) return;
        x = e.clientX / window.innerWidth;
        if (!raf) raf = requestAnimationFrame(apply);
      };
      const onIntroLight = (e: AnimationEvent) => {
        if (e.animationName !== 'hero-sheen') return;
        ready = true;
        if (!raf) raf = requestAnimationFrame(apply);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      title.addEventListener('animationend', onIntroLight);
      title.addEventListener('animationcancel', onIntroLight);
      cleanups.push(() => {
        window.removeEventListener('pointermove', onMove);
        title.removeEventListener('animationend', onIntroLight);
        title.removeEventListener('animationcancel', onIntroLight);
        cancelAnimationFrame(raf);
      });
    }

    const heroSlot = document.querySelector<HTMLElement>('[data-mark-slot="hero"]');
    if (heroSlot) {
      // With the 3D mark running, the scene answers the tap itself.
      const onPress = () => {
        if (documentMotionReduced() || document.documentElement.hasAttribute('data-mark3d')) return;
        heroSlot.removeAttribute('data-flip');
        void heroSlot.offsetWidth; // restart the animation on a second tap
        heroSlot.setAttribute('data-flip', '');
      };
      const onEnd = (e: AnimationEvent) => {
        if (e.animationName === 'mark-flip') heroSlot.removeAttribute('data-flip');
      };
      heroSlot.addEventListener('pointerdown', onPress);
      heroSlot.addEventListener('animationend', onEnd);
      cleanups.push(() => {
        heroSlot.removeEventListener('pointerdown', onPress);
        heroSlot.removeEventListener('animationend', onEnd);
      });
    }

    const waiting = [...document.querySelectorAll<HTMLElement>('[data-cv]:not([data-cv-done])')];
    if (waiting.length) {
      let handle = 0;
      const idle = typeof window.requestIdleCallback === 'function';
      const layOut = (s: HTMLElement) => s.setAttribute('data-cv-done', '');
      // One section per idle moment: each is a single layout of its own subtree, so none of them
      // turns into one long task. The attribute only marks it; the layout happens in the next frame.
      const next = () => {
        const s = waiting.shift();
        if (!s) return;
        layOut(s);
        handle = idle ? window.requestIdleCallback(next, { timeout: 2000 }) : window.setTimeout(next, 200);
      };
      const begin = () => {
        handle = idle ? window.requestIdleCallback(next, { timeout: 2000 }) : window.setTimeout(next, 200);
      };
      // The fragment's scroll position is computed right after the click, so lay the rest out first.
      const onLinkClick = (e: MouseEvent) => {
        if (!waiting.length) return;
        const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
        if (!a || !a.hash || a.origin !== location.origin || a.pathname !== location.pathname) return;
        for (const s of waiting.splice(0)) layOut(s);
      };
      if (document.readyState === 'complete') begin();
      else window.addEventListener('load', begin, { once: true });
      document.addEventListener('click', onLinkClick, true);
      cleanups.push(() => {
        window.removeEventListener('load', begin);
        document.removeEventListener('click', onLinkClick, true);
        if (idle) window.cancelIdleCallback(handle);
        else window.clearTimeout(handle);
      });
    }

    return () => {
      for (const c of cleanups) c();
    };
  }, []);
  return null;
}
