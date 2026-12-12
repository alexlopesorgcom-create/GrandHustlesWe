'use client';

import { useEffect, useState } from 'react';

/** Replay the intro and choose full / reduced motion (stored as a UI preference only). */
export function FooterControls({ replay, motion, full, reduced, home }: { replay: string; motion: string; full: string; reduced: string; home: string }) {
  const [mode, setMode] = useState<'full' | 'reduced'>('full');
  useEffect(() => {
    setMode(document.documentElement.dataset.motion === 'reduced' ? 'reduced' : 'full');
  }, []);
  const choose = (m: 'full' | 'reduced') => {
    setMode(m);
    document.documentElement.dataset.motion = m;
    try {
      localStorage.setItem('shv:motion', m);
    } catch {
      /* ignore */
    }
  };
  return (
    <ul className="site-footer__links">
      <li>
        <a href={`${home}?intro=1`}>{replay}</a>
      </li>
      <li>
        <span className="shv-small" style={{ color: 'var(--ink-faint)' }} id="motion-label">
          {motion}
        </span>
        <div className="shv-segmented" role="radiogroup" aria-labelledby="motion-label" style={{ marginTop: 6 }}>
          {(['full', 'reduced'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} className="shv-segmented__item" onClick={() => choose(m)}>
              {m === 'full' ? full : reduced}
            </button>
          ))}
        </div>
      </li>
    </ul>
  );
}
