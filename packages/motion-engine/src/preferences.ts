/**
 * Accessibility and performance gates. Every animated feature asks these first.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function onReducedMotionChange(cb: (reduced: boolean) => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const h = () => cb(mq.matches);
  mq.addEventListener('change', h);
  return () => mq.removeEventListener('change', h);
}

export type PerformanceTier = 'low' | 'medium' | 'high';

export interface DeviceSignals {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
  webgl: 0 | 1 | 2;
  reducedMotion: boolean;
  coarsePointer: boolean;
  /** CSS pixel area of the screen. */
  screenArea: number;
}

/**
 * Pure decision so it can be unit-tested. "low" = no WebGL scenes (static/CSS fallbacks),
 * "medium" = reduced particle counts and DPR ≤ 1.5, "high" = full experience, DPR ≤ 2.
 */
export function decideTier(s: DeviceSignals): PerformanceTier {
  if (s.webgl === 0 || s.saveData || s.reducedMotion) return 'low';
  const cores = s.hardwareConcurrency ?? 4;
  const mem = s.deviceMemory ?? 4;
  if (cores <= 2 || mem <= 2) return 'low';
  if (s.webgl === 1 || (s.coarsePointer && (cores <= 4 || mem <= 4))) return 'medium';
  if (cores >= 8 && mem >= 8 && !s.coarsePointer) return 'high';
  return s.screenArea > 2_000_000 ? 'medium' : 'high';
}

export function readDeviceSignals(): DeviceSignals {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  let webgl: 0 | 1 | 2 = 0;
  if (typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas');
      webgl = c.getContext('webgl2') ? 2 : c.getContext('webgl') ? 1 : 0;
    } catch {
      webgl = 0;
    }
  }
  return {
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    saveData: !!nav.connection?.saveData,
    webgl,
    reducedMotion: prefersReducedMotion(),
    coarsePointer: typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches,
    screenArea: typeof window !== 'undefined' ? window.screen.width * window.screen.height : 0,
  };
}

let cachedTier: PerformanceTier | null = null;
export function getPerformanceTier(): PerformanceTier {
  if (cachedTier) return cachedTier;
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null;
  cachedTier = forced === 'low' || forced === 'medium' || forced === 'high' ? forced : decideTier(readDeviceSignals());
  return cachedTier;
}
