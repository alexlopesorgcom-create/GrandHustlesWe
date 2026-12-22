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

/**
 * The page's own motion setting. A site may store the visitor's choice and write it to
 * `html[data-motion]` before first paint ('reduced' | 'full'); without that attribute the operating
 * system preference decides. Every animated feature of the page should ask this, not only the
 * media query, so the visitor's explicit choice wins in both directions.
 */
export function documentMotionReduced(): boolean {
  if (typeof document === 'undefined') return false;
  const m = document.documentElement.dataset.motion;
  if (m === 'reduced') return true;
  if (m === 'full') return false;
  return prefersReducedMotion();
}

/** Calls `cb` when the page's motion setting changes: the html attribute or the OS preference. */
export function onDocumentMotionChange(cb: (reduced: boolean) => void): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => undefined;
  let last = documentMotionReduced();
  const check = () => {
    const now = documentMotionReduced();
    if (now !== last) {
      last = now;
      cb(now);
    }
  };
  const mo = new MutationObserver(check);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  const off = onReducedMotionChange(check);
  return () => {
    mo.disconnect();
    off();
  };
}

export type PerformanceTier = 'low' | 'medium' | 'high';

export interface DeviceSignals {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
  webgl: 0 | 1 | 2;
  /**
   * WebGL exists but only through a software rasterizer (the browser reports a "major
   * performance caveat": no GPU, blocklisted driver, some virtual machines). Real-time 3D there
   * costs whole seconds of main-thread time, so it is treated like having no WebGL.
   */
  softwareRenderer?: boolean;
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
  if (s.webgl === 0 || s.softwareRenderer || s.saveData || s.reducedMotion) return 'low';
  const cores = s.hardwareConcurrency ?? 4;
  const mem = s.deviceMemory ?? 4;
  if (cores <= 2 || mem <= 2) return 'low';
  if (s.webgl === 1 || (s.coarsePointer && (cores <= 4 || mem <= 4))) return 'medium';
  if (cores >= 8 && mem >= 8 && !s.coarsePointer) return 'high';
  return s.screenArea > 2_000_000 ? 'medium' : 'high';
}

/** Renderer strings of software rasterizers (Chrome/ANGLE, Mesa, Windows' fallback driver). */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver/i;

export function isSoftwareRendererName(renderer: string): boolean {
  return SOFTWARE_RENDERER.test(renderer);
}

/** Probes WebGL once: whether it exists and whether it only runs in software. Frees the probe. */
function probeWebgl(): { webgl: 0 | 1 | 2; softwareRenderer: boolean } {
  const c = document.createElement('canvas');
  const gl2 = c.getContext('webgl2');
  const gl = (gl2 ?? c.getContext('webgl')) as WebGLRenderingContext | null;
  if (!gl) return { webgl: 0, softwareRenderer: false };
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  // Browsers that know the context is slow say so when asked not to accept that.
  const a = document.createElement('canvas');
  const fast = (a.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ?? a.getContext('webgl', { failIfMajorPerformanceCaveat: true })) as WebGLRenderingContext | null;
  fast?.getExtension('WEBGL_lose_context')?.loseContext();
  return { webgl: gl2 ? 2 : 1, softwareRenderer: !fast || isSoftwareRendererName(name) };
}

export function readDeviceSignals(): DeviceSignals {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  let webgl: 0 | 1 | 2 = 0;
  let softwareRenderer = false;
  if (typeof document !== 'undefined') {
    try {
      ({ webgl, softwareRenderer } = probeWebgl());
    } catch {
      webgl = 0;
    }
  }
  return {
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    saveData: !!nav.connection?.saveData,
    webgl,
    softwareRenderer,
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
