'use client';

import { Suspense, lazy, startTransition, useEffect, useRef, useState, type ReactNode } from 'react';

const Bouquet = lazy(() => import('./FloraPosterArt'));

/**
 * Draws the Atelier Flora poster's bouquet when the poster is about a screen and a half away, in a
 * transition so the work is split into short slices. Until then, and without JavaScript, it shows
 * `children`: the same poster with the wrap alone, which is also the first frame of its animation.
 */
export function LazyFloraArt({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        startTransition(() => setNear(true));
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={frame} className="flora-poster__frame">
      <Suspense fallback={children}>{near ? <Bouquet /> : children}</Suspense>
    </div>
  );
}
