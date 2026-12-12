/**
 * One shared requestAnimationFrame loop for the whole page. Subscribers return `false` to
 * unsubscribe; when nobody is subscribed the loop stops entirely (no idle CPU/GPU cost).
 * Hidden tabs pause automatically (rAF does not fire) and dt is capped to avoid jumps.
 */
export type TickCallback = (dt: number, time: number) => boolean | void;

const subscribers = new Set<TickCallback>();
let rafId: number | null = null;
let last = 0;

function frame(now: number) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
  last = now;
  for (const cb of [...subscribers]) {
    try {
      if (cb(dt, now / 1000) === false) subscribers.delete(cb);
    } catch (err) {
      subscribers.delete(cb);
      console.error('[motion-engine] tick error', err);
    }
  }
  rafId = subscribers.size ? requestAnimationFrame(frame) : null;
  if (rafId === null) last = 0;
}

export const ticker = {
  add(cb: TickCallback): () => void {
    subscribers.add(cb);
    if (rafId === null && typeof requestAnimationFrame !== 'undefined') {
      last = 0;
      rafId = requestAnimationFrame(frame);
    }
    return () => subscribers.delete(cb);
  },
  get active() {
    return subscribers.size;
  },
};
