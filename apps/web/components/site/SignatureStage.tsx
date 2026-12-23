'use client';

import { useEffect, useRef } from 'react';
import { getPerformanceTier } from '@shinovare/motion-engine';
import type { SceneController } from './signature-scene';
import { startIntro, type IntroHandle } from './hero-intro';
import { INTRO, resetHero, setHero } from './hero-state';

/**
 * Decides, before first paint, whether the Genesis intro plays: not with reduced motion, a deep
 * link, very few cores, no WebGL, or WebGL that only runs in software (failIfMajorPerformanceCaveat).
 * `?quality=high|medium` forces the 3D path (tests, demos); `?intro=1` replays it. If the page's
 * script never runs, the words come up on their own after a few seconds.
 */
export const INTRO_GATE_SCRIPT = `(function(){try{var d=document.documentElement;var q=new URLSearchParams(location.search);var f=q.get('intro');var Q=q.get('quality');if(f==='0'||d.dataset.motion==='reduced'||location.hash||Q==='low')return;var last=+localStorage.getItem('shv:intro')||0;if(f!=='1'&&Date.now()-last<864e5)return;if((navigator.hardwareConcurrency||8)<=2)return;var F=Q==='high'||Q==='medium';var o=F?{}:{failIfMajorPerformanceCaveat:true};var c=document.createElement('canvas');var g=c.getContext('webgl2',o)||c.getContext('webgl',o);if(!g)return;var x=g.getExtension('WEBGL_debug_renderer_info');var n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER));var l=g.getExtension('WEBGL_lose_context');if(l)l.loseContext();if(!F&&/swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver/i.test(n))return;d.dataset.intro='play';setTimeout(function(){if(d.dataset.intro==='play'){d.dataset.introWords='';d.dataset.intro='done'}},7000)}catch(e){}})();`;

function webgl(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Keys that move the page or the focus: pressing one skips the intro. */
const SKIP_KEYS = new Set(['Escape', 'Enter', ' ', 'Tab', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']);

/**
 * 01 GENESIS + the persistent 3D mark.
 *
 * The intro is shot in the hero itself (hero-intro.ts): the mark gathers from points of light in
 * the dark street, the lamp flickers on and lights it, the camera pulls back and the words come up.
 * It never covers the page or holds it: the words are there from the first paint (dim), scrolling
 * works, and any input skips it at once (the button, Escape or any key that moves, a wheel, a touch,
 * a click). It plays at most once a day and never with reduced motion.
 */
export function SignatureStage({ skipLabel, introLabel }: { skipLabel: string; introLabel: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctrlRef = useRef<SceneController | null>(null);

  useEffect(() => {
    const d = document.documentElement;
    let cancelled = false;
    let intro: IntroHandle | null = null;
    const words = () => {
      d.dataset.introWords = '';
    };
    const finish = () => {
      if (d.dataset.intro !== 'play') return;
      words();
      d.dataset.intro = 'done';
      unlisten();
    };
    const skip = () => {
      if (d.dataset.intro !== 'play') return;
      if (intro) intro.skip();
      else {
        // Skipped before it began: the lamp is simply on.
        setHero({ lampAt: performance.now() - 10_000, lamp: 1, zoom: 1 });
        finish();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (SKIP_KEYS.has(e.key)) skip();
    };
    const onPointer = (e: Event) => {
      // The skip button has its own click; everything else skips on the first touch.
      if (e.target instanceof Element && e.target.closest('#shv-intro-skip')) return;
      skip();
    };
    const skipBtn = document.getElementById('shv-intro-skip');
    const listeners: Array<[EventTarget, string, EventListener]> = [
      [document, 'keydown', onKey as EventListener],
      [window, 'wheel', skip],
      [window, 'touchstart', skip],
      [document, 'pointerdown', onPointer],
      [window, 'scroll', skip],
    ];
    if (skipBtn) listeners.push([skipBtn, 'click', skip]);
    const opts = { passive: true } as const;
    const unlisten = () => {
      for (const [t, type, fn] of listeners) t.removeEventListener(type, fn);
    };

    const tier = getPerformanceTier();
    const reduced = d.dataset.motion === 'reduced';
    const playing = d.dataset.intro === 'play';
    if (playing) {
      for (const [t, type, fn] of listeners) t.addEventListener(type, fn, opts);
      try {
        localStorage.setItem('shv:intro', String(Date.now()));
      } catch {
        /* private mode: the intro may replay, which is harmless */
      }
    }
    if (reduced || tier === 'low' || !webgl()) {
      finish();
      return () => {
        unlisten();
      };
    }

    const frame = document.querySelector<HTMLElement>('.site-hero');
    const markSlot = document.querySelector<HTMLElement>('[data-mark-slot="hero"]');
    let guard: ReturnType<typeof setTimeout> | undefined;
    const begin = () => {
      clearTimeout(guard);
      if (intro || cancelled || d.dataset.intro !== 'play') return;
      if (frame && markSlot) intro = startIntro({ frame, mark: markSlot, onWords: words, onEnd: finish });
      else finish();
    };
    if (playing) {
      // Until the mark is ready the shot holds on its first frame: the lamp off, the camera close.
      const f = frame?.getBoundingClientRect();
      const m = markSlot?.getBoundingClientRect();
      setHero({ lampAt: Number.POSITIVE_INFINITY, lamp: 0, zoom: INTRO.zoom, ...(f && m ? { ox: m.left - f.left + m.width / 2, oy: m.top - f.top + m.height / 2 } : {}) });
      // A slow phone does not hold the page: after 1.5 s the intro runs with whatever is ready.
      guard = setTimeout(begin, 1500);
    }

    const load = async () => {
      const { createSignatureScene } = await import('./signature-scene');
      if (cancelled || !canvasRef.current) return;
      const ctrl = createSignatureScene(canvasRef.current, { tier, onReady: begin });
      ctrlRef.current = ctrl;
      if (d.dataset.intro === 'play') ctrl.prepareIntro();
    };

    let idleId: number | undefined;
    if (playing) {
      // The mark is part of the shot: load it now. If it fails, the intro goes on without it and the
      // photograph of the mark comes back when it ends.
      void load().catch(begin);
    } else {
      const start = () => void load().catch(() => undefined);
      if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(start, { timeout: 1500 });
      else idleId = globalThis.setTimeout(start, 600) as unknown as number;
    }

    return () => {
      cancelled = true;
      clearTimeout(guard);
      if (idleId !== undefined && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      unlisten();
      intro?.stop();
      resetHero();
      ctrlRef.current?.dispose();
      ctrlRef.current = null;
    };
  }, []);

  return (
    <>
      <div className="site-intro" role="presentation" style={{ ['--intro-ms' as string]: `${INTRO.length * 1000}ms` }}>
        <div className="site-intro__bar">
          <span className="site-intro__progress" aria-hidden="true" />
          <button id="shv-intro-skip" type="button" className="shv-btn" data-variant="ghost" data-size="s" aria-label={`${skipLabel} — ${introLabel}`}>
            <span className="shv-btn__face">{skipLabel}</span>
          </button>
        </div>
      </div>
      <canvas ref={canvasRef} className="site-stage" aria-hidden="true" />
    </>
  );
}
