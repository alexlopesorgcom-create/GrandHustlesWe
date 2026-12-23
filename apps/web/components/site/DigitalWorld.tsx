'use client';

import { startTransition, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { DELIVERY_STATUS, StatusBadge } from '@shinovare/design-system/react';
import type { MaterialId } from '@shinovare/design-system';
import type { Division, Lang } from '@/lib/content/site';
import { DEMOS } from './demos';
import { MaterialSpecimen } from './MaterialSpecimen';

const TONE_COLOR: Record<string, string> = {
  success: 'var(--shv-signal-success)',
  info: 'var(--shv-signal-info)',
  warning: 'var(--shv-signal-warning)',
  neutral: 'var(--ink-faint)',
};

/**
 * 03 DIGITAL WORLD — vertical tablist (arrow keys, Home/End) + panel whose entrance differs per
 * division. Each panel shows the division's material on a specimen; the material of the previous
 * division is kept so the new one can sweep across it.
 *
 * A press answers in two steps: the tab is selected in the same frame, and the new panel (its
 * demo, its specimen) is built in a transition right after, so the tab never waits for the panel.
 * Several quick presses only build the last panel.
 */
export function DigitalWorld({ id, divisions, lang, labels }: { id?: string; divisions: Division[]; lang: Lang; labels: { demo: string; status: string } }) {
  const [active, setActive] = useState(0);
  const [panel, setPanel] = useState<{ i: number; seq: number; from?: MaterialId }>({ i: 0, seq: 0 });
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  // The panel on screen: the sweep starts from its material, not from one that was never shown.
  const onScreen = useRef(0);
  useEffect(() => {
    onScreen.current = panel.i;
  }, [panel.i]);
  const select = (i: number, focus = false) => {
    const n = (i + divisions.length) % divisions.length;
    const from = n !== onScreen.current ? divisions[onScreen.current]!.material : undefined;
    setActive(n);
    startTransition(() => setPanel((p) => ({ i: n, seq: p.seq + 1, from })));
    if (focus) tabs.current[n]?.focus();
  };
  // The theatre's "Try the demo" links open their division here.
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  });
  useEffect(() => {
    const open = (e: Event) => {
      const i = divisions.findIndex((d) => d.id === (e as CustomEvent<string>).detail);
      if (i >= 0) selectRef.current(i, true);
    };
    window.addEventListener('shv:division', open);
    return () => window.removeEventListener('shv:division', open);
  }, [divisions]);
  const onKey = (e: KeyboardEvent) => {
    const map: Record<string, number> = { ArrowDown: active + 1, ArrowRight: active + 1, ArrowUp: active - 1, ArrowLeft: active - 1, Home: 0, End: divisions.length - 1 };
    if (e.key in map) {
      e.preventDefault();
      select(map[e.key]!, true);
    }
  };
  const d = divisions[panel.i]!;
  const Demo = DEMOS[d.id];
  return (
    <div id={id} className="site-world">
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
          key={`${d.id}-${panel.seq}`}
          id={`panel-${d.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${d.id}`}
          className="site-world__card"
          data-enter={d.transition}
          tabIndex={0}
        >
          <div className="site-world__top">
            <div className="site-world__intro">
              <div className="site-world__head">
                <h3 className="site-world__title">{d.name}</h3>
                <StatusBadge status={d.status} lang={lang} />
              </div>
              <p className="site-world__identity">{d.identity}</p>
              <p className="site-world__body">{d.body}</p>
            </div>
            <MaterialSpecimen material={d.material} from={panel.from} lang={lang} />
          </div>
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
