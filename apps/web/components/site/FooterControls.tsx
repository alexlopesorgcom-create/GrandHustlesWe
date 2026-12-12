'use client';

import { useEffect, useState } from 'react';
import { Segmented } from '@shinovare/design-system/react';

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
        <span className="shv-small" style={{ color: 'var(--ink-faint)' }} aria-hidden="true">
          {motion}
        </span>
        <div style={{ marginTop: 6 }}>
          <Segmented
            label={motion}
            value={mode}
            onChange={choose}
            options={[
              { value: 'full', label: full },
              { value: 'reduced', label: reduced },
            ]}
          />
        </div>
      </li>
    </ul>
  );
}
