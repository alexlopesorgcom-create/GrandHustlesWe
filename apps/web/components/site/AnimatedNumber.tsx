'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { SPRINGS, Spring, documentMotionReduced, ticker } from '@shinovare/motion-engine';

// Layout effects warn during server rendering; the server has nothing to animate anyway.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * A number that counts to its new value instead of jumping, so a change in the estimate reads as a
 * change. The moving digits are hidden from assistive technology; a hidden copy of the final value
 * is what a screen reader (and the surrounding live region) reads. With reduced motion the value
 * changes at once. React renders the first value only; the tween writes the text node directly, so
 * a change never re-renders the component 60 times a second.
 */
export function AnimatedNumber({ value, format = String, duration = 0.65 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const first = useRef(format(value));

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const write = (n: number) => {
      const s = format(n);
      const node = el.firstChild;
      if (node && node.nodeType === Node.TEXT_NODE) node.nodeValue = s;
      else el.textContent = s;
    };
    const from = shown.current;
    if (from === value || documentMotionReduced()) {
      shown.current = value;
      write(value);
      return;
    }
    // A real spring (motion-engine, gentle) instead of a fixed tween: the figure
    // settles with a slight overshoot when the estimate changes, like the
    // configurators in the reference reels. Normalised 0 -> 1 so the same
    // spring serves dollars, hours and weeks; it always rests on the exact value.
    void duration;
    const spring = new Spring(0, SPRINGS.gentle);
    spring.set(1);
    const off = ticker.add((dt) => {
      const done = spring.step(dt);
      const v = done ? value : from + (value - from) * spring.value;
      shown.current = v;
      write(Math.round(v));
      return !done;
    });
    // Interrupted by a newer value: the next tween starts from the number on screen.
    return () => {
      off();
    };
  }, [value, format, duration]);

  return (
    <>
      <span ref={ref} aria-hidden="true" className="site-num">
        {first.current}
      </span>
      <span className="shv-visually-hidden">{format(value)}</span>
    </>
  );
}
