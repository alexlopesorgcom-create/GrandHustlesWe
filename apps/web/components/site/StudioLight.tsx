'use client';

import { useEffect, useRef } from 'react';
import { documentMotionReduced, onDocumentMotionChange } from '@shinovare/motion-engine';
import { startStudioLight } from './studio-light';

/**
 * The night light of the evolution scene (studio-light.ts): two lamps hanging above the mark, with
 * light rain. Two decorative canvases, placed after the content of the sticky frame they fill: the
 * light behind the mark, the rain and dust in front of it. Both start transparent and come on once
 * drawn, so the first paint never waits for them. (The hero has its own night street:
 * NightStreet.tsx.)
 */
const TUNE = {
  evolution: { rain: 0.55 },
} as const;

export function StudioLight({ slot = 'evolution', foot, floor }: { slot?: 'evolution'; foot?: number; floor?: boolean }) {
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
