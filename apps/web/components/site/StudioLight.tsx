'use client';

import { useEffect, useRef } from 'react';
import { documentMotionReduced, onDocumentMotionChange } from '@shinovare/motion-engine';
import { startStudioLight } from './studio-light';

/**
 * The lamps over the mark and the dust in their light (studio-light.ts). Two decorative canvases,
 * placed after the content of the frame they fill (the hero, or the evolution scene's sticky frame):
 * the beams behind the mark, the dust in front of it. Both start transparent and fade in once drawn,
 * so the first paint and the LCP never wait for them.
 */
/** The hero's slot is large and its lamps would hang far above the window: they hang lower there,
 *  and a little brighter, so the bright part of each beam is on screen. */
const HERO = { lift: 0.42, gain: 1.3 };

export function StudioLight({ slot = 'hero', foot, floor }: { slot?: 'hero' | 'evolution'; foot?: number; floor?: boolean }) {
  const beamsRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const beamsCanvas = beamsRef.current;
    const dustCanvas = dustRef.current;
    const hero = dustCanvas?.parentElement;
    const mark = hero?.querySelector<HTMLElement>(`[data-mark-slot="${slot}"]`);
    if (!beamsCanvas || !dustCanvas || !hero || !mark || typeof ResizeObserver === 'undefined') return;
    const tune = slot === 'hero' ? HERO : {};
    return startStudioLight({ hero, mark, foot, floor, ...tune, beamsCanvas, dustCanvas, isReduced: documentMotionReduced, onReducedChange: onDocumentMotionChange });
  }, [slot, foot, floor]);

  return (
    <>
      <canvas ref={beamsRef} className="site-light__beams" aria-hidden="true" />
      <canvas ref={dustRef} className="site-light__dust" aria-hidden="true" />
    </>
  );
}
