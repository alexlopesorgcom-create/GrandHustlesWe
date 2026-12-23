'use client';

import { useEffect, useRef, useState } from 'react';
import { documentMotionReduced, getPerformanceTier, onDocumentMotionChange } from '@shinovare/motion-engine';
import { startNightStill, startNightStreet } from './night-street';
import { hero } from './hero-state';

/** The hero, the mark's slot in it and the bar's height, once they are in the document. */
function heroOf(canvas: HTMLCanvasElement | null) {
  const frame = canvas?.parentElement;
  const mark = frame?.querySelector<HTMLElement>('[data-mark-slot="hero"]');
  if (!canvas || !frame || !mark || typeof ResizeObserver === 'undefined') return null;
  const bar = document.querySelector<HTMLElement>('.site-nav');
  const words = frame.querySelector<HTMLElement>('.site-hero__copy > .shv-eyebrow');
  return { canvas, frame, mark, words, barHeight: () => bar?.offsetHeight ?? 64 };
}

/** The visitor asked the browser to save data. */
function savesData() {
  return !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}

/**
 * The hero's night street (night-street.ts): a lamp post in foggy air and falling snow, drawn with
 * WebGL 2 behind the mark. One decorative canvas placed after the hero's content; it starts
 * transparent and comes on once its first frame is drawn, so the first paint and the LCP never
 * wait for it.
 *
 * The hero camera and the lamp's cue come from hero-state.ts: the intro (hero-intro.ts) and the
 * scroll (HeroScroll.tsx) direct them, so the street, the mark and the words move as one shot.
 *
 * Where WebGL scenes should not run (tier "low": a software GPU, little memory, saved data, reduced
 * motion) or cannot (no WebGL 2), a picture of the same scene takes its place. With saved data
 * nothing is downloaded and the hero keeps its CSS night (site.css).
 */
export function NightStreet() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLImageElement>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const frame = heroOf(canvasRef.current);
    if (!frame) return;
    const picture = () => {
      if (!savesData()) setStill(true);
    };
    const tier = getPerformanceTier();
    if (tier === 'low') {
      picture();
      return;
    }
    return startNightStreet({
      ...frame,
      tier,
      isReduced: documentMotionReduced,
      onReducedChange: onDocumentMotionChange,
      onFallback: picture,
      view: () => hero,
      interactive: true,
      // The intro is shot in the street: its first frame cannot wait for an idle moment.
      eager: document.documentElement.dataset.intro === 'play',
    });
  }, []);

  useEffect(() => {
    const frame = heroOf(canvasRef.current);
    const img = stillRef.current;
    if (!still || !frame || !img) return;
    return startNightStill({ img, frame: frame.frame, mark: frame.mark, words: frame.words, barHeight: frame.barHeight });
  }, [still]);

  return (
    <>
      {still && <img ref={stillRef} className="site-night site-night--still" alt="" decoding="async" />}
      <canvas ref={canvasRef} className="site-night" aria-hidden="true" />
    </>
  );
}
