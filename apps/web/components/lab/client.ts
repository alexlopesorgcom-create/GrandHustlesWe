import { useEffect, useState } from 'react';
import { decideTier, documentMotionReduced, onDocumentMotionChange, readDeviceSignals, type PerformanceTier } from '@shinovare/motion-engine';

/** The page's motion setting (the footer choice, else the system), followed live. */
export function useMotionReduced(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(documentMotionReduced());
    return onDocumentMotionChange(setReduced);
  }, []);
  return reduced;
}

/**
 * Quality tier for a Lab 3D scene. Unlike the home page, reduced motion does not remove the 3D
 * here: the object is the content, so it is drawn still and only moves when the visitor moves it.
 * Software WebGL, no WebGL, data saving and very small devices still get the still images.
 * `?quality=low|medium|high` forces a tier (tests, posters).
 */
export function labTier(): PerformanceTier {
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'low' || q === 'medium' || q === 'high') return q;
  return decideTier({ ...readDeviceSignals(), reducedMotion: false });
}

/** Replaces the query of the current URL, keeping the parameters this page does not own. */
export function replaceQuery(own: string[], next: URLSearchParams) {
  const url = new URL(location.href);
  for (const k of own) url.searchParams.delete(k);
  for (const [k, v] of next) url.searchParams.set(k, v);
  history.replaceState(history.state, '', url);
}
