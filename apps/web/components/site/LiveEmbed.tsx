'use client';

import { useState } from 'react';

/** Loads a live page into a device frame only when asked (keeps the home page light). */
export function LiveEmbed({ src, title, cta, poster }: { src: string; title: string; cta: string; poster: React.ReactNode }) {
  const [live, setLive] = useState(false);
  return live ? (
    <iframe className="site-live" src={src} title={title} loading="lazy" referrerPolicy="same-origin" />
  ) : (
    <div className="site-live-poster">
      {poster}
      <button type="button" className="shv-btn" data-variant="primary" data-size="s" onClick={() => setLive(true)}>
        <span className="shv-btn__face">{cta}</span>
      </button>
    </div>
  );
}
