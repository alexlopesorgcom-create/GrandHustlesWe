'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { DELIVERY_STATUS, StatusBadge } from '@shinovare/design-system/react';
import type { Division, Lang } from '@/lib/content/site';
import { DEMOS } from './demos';

const TONE_COLOR: Record<string, string> = {
  success: 'var(--shv-signal-success)',
  info: 'var(--shv-signal-info)',
  warning: 'var(--shv-signal-warning)',
  neutral: 'var(--ink-faint)',
};

/** 03 DIGITAL WORLD — vertical tablist (arrow keys, Home/End) + panel whose entrance differs per division. */
export function DigitalWorld({ divisions, lang, labels }: { divisions: Division[]; lang: Lang; labels: { demo: string; status: string } }) {
  const [active, setActive] = useState(0);
  const [seq, setSeq] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const select = (i: number, focus = false) => {
    const n = (i + divisions.length) % divisions.length;
    setActive(n);
    setSeq((s) => s + 1);
    if (focus) tabs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const map: Record<string, number> = { ArrowDown: active + 1, ArrowRight: active + 1, ArrowUp: active - 1, ArrowLeft: active - 1, Home: 0, End: divisions.length - 1 };
    if (e.key in map) {
      e.preventDefault();
      select(map[e.key]!, true);
    }
  };
  const d = divisions[active]!;
  const Demo = DEMOS[d.id];
  return (
    <div className="site-world">
      <div className="site-world__tabs" role="tablist" aria-orientation="vertical" aria-label={lang === 'es' ? 'Divisiones de SHINOVARE' : 'SHINOVARE divisions'} onKeyDown={onKey}>
        {divisions.map((div, i) => (
          <button
            key={div.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            id={`tab-${div.id}`}
            aria-selected={i === active}
            aria-controls={`panel-${div.id}`}
            tabIndex={i === active ? 0 : -1}
            className="site-world__tab"
            onClick={() => select(i)}
          >
            <span className="site-world__num">{String(i + 1).padStart(2, '0')}</span>
            <span className="site-world__name">{div.name}</span>
            <span className="site-world__dot" style={{ ['--tone' as string]: TONE_COLOR[DELIVERY_STATUS[div.status].tone] }} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="site-world__panel">
        <article
          key={`${d.id}-${seq}`}
          id={`panel-${d.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${d.id}`}
          className={`site-world__card shv-mat-${d.material === 'polished' ? 'polished' : 'matte'}`}
          data-enter={d.transition}
          tabIndex={0}
        >
          <div className="site-world__head">
            <h3 className="site-world__title">{d.name}</h3>
            <StatusBadge status={d.status} lang={lang} />
          </div>
          <p className="site-world__identity">{d.identity}</p>
          <p className="site-world__body">{d.body}</p>
          <div className="site-world__demo">
            <p className="shv-eyebrow" style={{ margin: 0 }}>
              {labels.demo}
            </p>
            <Demo lang={lang} />
          </div>
          <p className="site-world__status">
            <span className="shv-eyebrow">{labels.status}</span>
            <span>{d.statusNote}</span>
          </p>
        </article>
      </div>
    </div>
  );
}
