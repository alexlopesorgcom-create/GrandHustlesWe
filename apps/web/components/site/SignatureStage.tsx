'use client';

import { useEffect, useRef } from 'react';
import { getPerformanceTier } from '@shinovare/motion-engine';
import type { SceneController } from './signature-scene';

const INTRO_MS = 4200;

/**
 * Decides, before first paint, whether the Genesis intro plays: not with reduced motion, a deep
 * link, very few cores, no WebGL, or WebGL that only runs in software (failIfMajorPerformanceCaveat).
 * `?quality=high|medium` forces the 3D path (tests, demos); `?intro=1` replays it.
 */
export const INTRO_GATE_SCRIPT = `(function(){try{var d=document.documentElement;var q=new URLSearchParams(location.search);var f=q.get('intro');var Q=q.get('quality');if(f==='0'||d.dataset.motion==='reduced'||location.hash||Q==='low')return;var last=+localStorage.getItem('shv:intro')||0;if(f!=='1'&&Date.now()-last<864e5)return;if((navigator.hardwareConcurrency||8)<=2)return;var F=Q==='high'||Q==='medium';var o=F?{}:{failIfMajorPerformanceCaveat:true};var c=document.createElement('canvas');var g=c.getContext('webgl2',o)||c.getContext('webgl',o);if(!g)return;var x=g.getExtension('WEBGL_debug_renderer_info');var n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER));var l=g.getExtension('WEBGL_lose_context');if(l)l.loseContext();if(!F&&/swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver/i.test(n))return;d.dataset.intro='play';setTimeout(function(){if(d.dataset.intro==='play')d.dataset.intro='done'},9000)}catch(e){}})();`;

function webgl(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * 01 GENESIS + the persistent 3D mark. The intro is skippable (button, Escape), plays at most
 * once a day, never with reduced motion, and the page underneath is fully usable without it.
 */
export function SignatureStage({ skipLabel, introLabel }: { skipLabel: string; introLabel: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctrlRef = useRef<SceneController | null>(null);

  useEffect(() => {
    const d = document.documentElement;
    let cancelled = false;
    let leaveTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (d.dataset.intro !== 'play') return;
      d.dataset.intro = 'leaving';
      leaveTimer = setTimeout(() => (d.dataset.intro = 'done'), 1100);
    };
    const skip = () => {
      ctrlRef.current?.skipIntro();
      finish();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && d.dataset.intro === 'play') skip();
    };
    document.addEventListener('keydown', onKey);
    const skipBtn = document.getElementById('shv-intro-skip');
    skipBtn?.addEventListener('click', skip);

    const tier = getPerformanceTier();
    const reduced = d.dataset.motion === 'reduced';
    if (reduced || tier === 'low' || !webgl()) {
      finish();
      return () => {
        document.removeEventListener('keydown', onKey);
        skipBtn?.removeEventListener('click', skip);
      };
    }

    const load = async () => {
      const { createSignatureScene } = await import('./signature-scene');
      if (cancelled || !canvasRef.current) return;
      const ctrl = createSignatureScene(canvasRef.current, { tier });
      ctrlRef.current = ctrl;
      if (d.dataset.intro === 'play') {
        try {
          localStorage.setItem('shv:intro', String(Date.now()));
        } catch {
          /* private mode: the intro may replay, which is harmless */
        }
        await ctrl.playIntro(INTRO_MS);
        finish();
      }
    };

    let idleId: number | undefined;
    if (d.dataset.intro === 'play') {
      // If the 3D bundle is slow, do not hold people hostage: release after 2.5 s.
      const guard = setTimeout(() => {
        if (!ctrlRef.current) finish();
      }, 2500);
      load()
        .catch(finish)
        .finally(() => clearTimeout(guard));
    } else {
      const start = () => void load().catch(() => undefined);
      if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(start, { timeout: 1500 });
      else idleId = globalThis.setTimeout(start, 600) as unknown as number;
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      clearTimeout(leaveTimer);
      document.removeEventListener('keydown', onKey);
      skipBtn?.removeEventListener('click', skip);
      ctrlRef.current?.dispose();
      ctrlRef.current = null;
    };
  }, []);

  return (
    <>
      <div className="site-intro" role="presentation">
        <div className="site-intro__ui">
          <p className="site-intro__word" aria-hidden="true">
            SHINOVARE
          </p>
          <div className="site-intro__bar">
            <span className="site-intro__progress" aria-hidden="true" />
            <button id="shv-intro-skip" type="button" className="shv-btn" data-variant="ghost" data-size="s" aria-label={`${skipLabel} — ${introLabel}`}>
              <span className="shv-btn__face">{skipLabel}</span>
            </button>
          </div>
        </div>
      </div>
      <canvas ref={canvasRef} className="site-stage" aria-hidden="true" />
    </>
  );
}
