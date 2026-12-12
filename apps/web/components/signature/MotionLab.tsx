'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { CURVES, cssCurve, type CurveName } from '@shinovare/motion-engine';
import { Button } from '@shinovare/design-system/react';
import type { GuideCopy } from './copy';

const DEMO_MS = 1200;

/** True when the OS asks for reduced motion or the site's footer switch is set to "reduced". */
function useAnyReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReduced(mq.matches || document.documentElement.dataset.motion === 'reduced');
    read();
    mq.addEventListener('change', read);
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    return () => {
      mq.removeEventListener('change', read);
      mo.disconnect();
    };
  }, []);
  return reduced;
}

export function MotionLab({ copy, durations }: { copy: GuideCopy['motion']; durations: Record<string, string> }) {
  const reduced = useAnyReducedMotion();
  const [at, setAt] = useState<0 | 1>(0);
  const max = Math.max(...Object.values(durations).map((v) => parseFloat(v)));

  return (
    <div className="sg-motion">
      <div>
        <h3 className="sg-sub">{copy.durations}</h3>
        <ol className="sg-durations">
          {Object.entries(durations).map(([name, value]) => (
            <li key={name}>
              <code>duration-{name}</code>
              <span className="sg-durations__bar" style={{ width: `${(parseFloat(value) / max) * 100}%` }} aria-hidden="true" />
              <code className="sg-durations__value">{value}</code>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <div className="sg-motion__head">
          <h3 className="sg-sub" style={{ margin: 0 }}>
            {copy.curves}
          </h3>
          <Button variant="secondary" size="s" onClick={() => setAt((v) => (v === 0 ? 1 : 0))} aria-describedby={reduced ? 'sg-reduced-note' : undefined}>
            {copy.play} {at === 0 ? '→' : '←'}
          </Button>
        </div>
        {reduced ? (
          <p id="sg-reduced-note" className="shv-small sg-note" style={{ marginTop: 10 }}>
            {copy.reducedNote}
          </p>
        ) : null}
        <ul className="sg-curves">
          {(Object.keys(CURVES) as CurveName[]).map((name) => {
            const [x1, y1, x2, y2] = CURVES[name];
            const d = `M0 100 C${x1 * 100} ${100 - y1 * 100} ${x2 * 100} ${100 - y2 * 100} 100 0`;
            return (
              <li key={name} className="sg-curve">
                <svg viewBox="-6 -6 112 112" className="sg-curve__plot" aria-hidden="true">
                  <rect x="0" y="0" width="100" height="100" className="sg-curve__frame" />
                  <line x1="0" y1="100" x2={x1 * 100} y2={100 - y1 * 100} className="sg-curve__handle" />
                  <line x1="100" y1="0" x2={x2 * 100} y2={100 - y2 * 100} className="sg-curve__handle" />
                  <path d={d} className="sg-curve__line" />
                </svg>
                <div className="sg-curve__body">
                  <p className="sg-curve__name">{name}</p>
                  <code className="sg-curve__value">{cssCurve(name)}</code>
                  <p className="sg-curve__use">{copy.curveUse[name]}</p>
                  <div className="sg-curve__track" aria-hidden="true">
                    <span
                      className="sg-curve__dot"
                      style={
                        {
                          // The moving element spans the track, so 100% is the track width; the visible dot is its ::before.
                          transform: `translateX(calc(${at} * (100% - 12px)))`,
                          transition: reduced ? 'none' : `transform ${DEMO_MS}ms ${cssCurve(name)}`,
                        } as CSSProperties
                      }
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
