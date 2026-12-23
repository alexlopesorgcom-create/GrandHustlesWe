'use client';

import { useEffect, useRef } from 'react';
import { documentMotionReduced, getPerformanceTier, onDocumentMotionChange } from '@shinovare/motion-engine';
import { startNightStreet } from './night-street';

/**
 * The hero's night street (night-street.ts): a lamp post in foggy air and falling snow, drawn with
 * WebGL 2 behind the mark. One decorative canvas placed after the hero's content; it starts
 * transparent and comes on once its first frame is drawn, so the first paint and the LCP never
 * wait for it. Without WebGL 2 the hero keeps its CSS night (site.css).
 */
export function NightStreet() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const frame = canvas?.parentElement;
    const mark = frame?.querySelector<HTMLElement>('[data-mark-slot="hero"]');
    if (!canvas || !frame || !mark || typeof ResizeObserver === 'undefined') return;
    const bar = document.querySelector<HTMLElement>('.site-nav');
    return startNightStreet({
      canvas,
      frame,
      mark,
      tier: getPerformanceTier(),
      isReduced: documentMotionReduced,
      onReducedChange: onDocumentMotionChange,
      barHeight: () => bar?.offsetHeight ?? 72,
    });
  }, []);

  return <canvas ref={ref} className="site-night" aria-hidden="true" />;
}
