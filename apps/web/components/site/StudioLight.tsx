'use client';

import { useEffect, useRef } from 'react';
import { documentMotionReduced, onDocumentMotionChange } from '@shinovare/motion-engine';
import { startStudioLight } from './studio-light';

/**
 * The night light of the page (studio-light.ts). Two decorative canvases, placed after the content
 * of the frame they fill (the hero, or the evolution scene's sticky frame): the light and its lamps
 * behind the mark, the rain and dust in front of it. Both start transparent and come on once drawn,
 * so the first paint and the LCP never wait for them.
 */
/** The hero is a wet street under a lamp post, its heads just above the mark and brighter; the
 *  evolution scene keeps two lamps hanging above the mark, with lighter rain. */
const TUNE = {
  hero: { variant: 'street', lift: 0.22, gain: 1.7, rain: 1 },
  evolution: { variant: 'spots', rain: 0.55 },
} as const;

export function StudioLight({ slot = 'hero', foot, floor }: { slot?: 'hero' | 'evolution'; foot?: number; floor?: boolean }) {
  const beamsRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const beamsCanvas = beamsRef.current;
    const dustCanvas = dustRef.current;
    const hero = dustCanvas?.parentElement;
    const mark = hero?.querySelector<HTMLElement>(`[data-mark-slot="${slot}"]`);
    if (!beamsCanvas || !dustCanvas || !hero || !mark || typeof ResizeObserver === 'undefined') return;
    return startStudioLight({ hero, mark, foot, floor, ...TUNE[slot], beamsCanvas, dustCanvas, isReduced: documentMotionReduced, onReducedChange: onDocumentMotionChange });
  }, [slot, foot, floor]);

  return (
    <>
      <canvas ref={beamsRef} className="site-light__beams" aria-hidden="true" />
      <canvas ref={dustRef} className="site-light__dust" aria-hidden="true" />
    </>
  );
}
