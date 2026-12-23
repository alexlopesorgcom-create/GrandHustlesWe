import { hero, INTRO, introZoom, setHero } from './hero-state';
import { lampOn } from './night-street';

export type IntroHandle = {
  /** Jumps to the end at once: the lamp on, the camera at rest, the words up. */
  skip(): void;
  /** Stops directing without touching anything (the page is going away). */
  stop(): void;
};

/**
 * Directs the intro (hero-state.ts, INTRO): one clock for the street, the mark and the words.
 * Each frame it writes the camera's zoom about the mark's centre and the lamp's level; the street
 * and the mark read them in their own frames. At `wordsAt` it calls `onWords` (the page lights its
 * words); at the end, or when skipped, `onEnd`. The page stays usable all along: nothing here
 * blocks scrolling or input, and any of them skips it (SignatureStage.tsx).
 */
export function startIntro(o: { frame: HTMLElement; mark: HTMLElement; onWords: () => void; onEnd: () => void }): IntroHandle {
  const t0 = performance.now();
  const lampAt = t0 + INTRO.lampAt * 1000;
  let words = false;
  let done = false;
  let raf = 0;

  // The mark's centre in the frame, read each frame: the fonts can still move it while they load.
  const centre = () => {
    const f = o.frame.getBoundingClientRect();
    const m = o.mark.getBoundingClientRect();
    return { ox: m.left - f.left + m.width / 2, oy: m.top - f.top + m.height / 2 };
  };

  const end = () => {
    if (done) return;
    done = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    setHero({ zoom: 1, introAt: Number.NaN, lamp: 1 });
    if (!words) o.onWords();
    o.onEnd();
  };

  const tick = (now: number) => {
    raf = 0;
    if (done) return;
    const t = (now - t0) / 1000;
    setHero({ zoom: introZoom(t), lamp: lampOn((now - lampAt) / 1000), ...centre() });
    if (!words && t >= INTRO.wordsAt) {
      words = true;
      o.onWords();
    }
    if (t >= INTRO.length) return end();
    raf = requestAnimationFrame(tick);
  };

  setHero({ introAt: t0, lampAt, lamp: 0, zoom: INTRO.zoom, dy: 0, ...centre() });
  raf = requestAnimationFrame(tick);

  return {
    skip() {
      if (done) return;
      // The lamp has been on for a while: no flicker after a skip.
      setHero({ lampAt: performance.now() - 10_000 });
      end();
    },
    stop() {
      done = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (!Number.isNaN(hero.introAt)) setHero({ zoom: 1, introAt: Number.NaN, lamp: 1 });
    },
  };
}
