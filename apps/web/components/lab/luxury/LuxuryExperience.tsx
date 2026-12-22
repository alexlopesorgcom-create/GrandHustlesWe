'use client';

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button, Segmented, formatMoney } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';
import { CASES, DEFAULT_WATCH, DIALS, LUXURY_COPY, PARTS, STRAPS, SWATCH, parseWatch, watchPrice, watchQuery, watchReference, type PartId, type WatchConfig } from '@/lib/lab/luxury';
import { labTier, replaceQuery, useMotionReduced } from '../client';
import type { WatchScene } from './watch-scene';
import './luxury.css';

type Mode = 'poster' | 'loading' | '3d' | 'still';

/**
 * Maison Oblique · Calibre 33. The watch is drawn in 3D when the device can (watch-scene.ts,
 * loaded on demand); otherwise two still images, assembled and exploded, cross-fade with the
 * slider. Everything the 3D shows is also said in text: the parts list and its descriptions.
 */
export function LuxuryExperience({ lang }: { lang: Lang }) {
  const t = LUXURY_COPY[lang];
  const reduced = useMotionReduced();
  const [config, setConfig] = useState<WatchConfig>(DEFAULT_WATCH);
  const [explode, setExplode] = useState(0);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [mode, setMode] = useState<Mode>('poster');
  const [poster, setPoster] = useState<'assembled' | 'exploded' | null>(null);
  const [status, setStatus] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<WatchScene | null>(null);
  const touched = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const hintId = useId();
  const partsId = useId();

  // A shared link opens its configuration; ?still= renders the posters.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setConfig(parseWatch(params));
    const still = params.get('still');
    if (still === 'assembled' || still === 'exploded') {
      setPoster(still);
      setExplode(still === 'exploded' ? 1 : 0);
      touched.current = true;
    }
  }, []);

  // Keep the link in step with the configuration.
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    replaceQuery(['case', 'dial', 'strap'], new URLSearchParams(watchQuery(config)));
  }, [config]);

  // Load the 3D scene when the stage comes near the screen, if the device can draw it.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let cancelled = false;
    let started = false;
    const start = async () => {
      if (started) return;
      started = true;
      const tier = labTier();
      if (tier === 'low') {
        setMode('still');
        return;
      }
      setMode('loading');
      try {
        await document.fonts?.ready;
        const { createWatchScene } = await import('./watch-scene');
        if (cancelled || !canvasRef.current) return;
        const params = new URLSearchParams(location.search);
        const still = params.get('still');
        const scene = createWatchScene(canvasRef.current, {
          tier,
          reduced: documentReduced(),
          config: parseWatch(params),
          explode: still === 'exploded' ? 1 : 0,
          still: still === 'assembled' || still === 'exploded',
        });
        sceneRef.current = scene;
        canvasRef.current.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setMode('still');
        });
        await scene.ready;
        if (cancelled) return;
        setMode('3d');
        el.dataset.ready = '';
      } catch {
        if (!cancelled) setMode('still');
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          io.disconnect();
          void start();
        }
      },
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // The first time the 3D is on screen, the watch opens once by itself: that is what the page is about.
  useEffect(() => {
    if (mode !== '3d' || touched.current || reduced) return;
    const id = setTimeout(() => {
      if (!touched.current) setExplode(0.62);
    }, 650);
    return () => clearTimeout(id);
  }, [mode, reduced]);

  useEffect(() => sceneRef.current?.setExplode(explode), [explode, mode]);
  useEffect(() => sceneRef.current?.setConfig(config), [config, mode]);
  useEffect(() => sceneRef.current?.setReduced(reduced), [reduced, mode]);
  useEffect(() => {
    const scene = sceneRef.current;
    scene?.select(selected);
    const tag = tagRef.current;
    if (!scene || !tag || !selected) {
      scene?.onFrame(null);
      return;
    }
    const place = () => {
      const a = scene.anchor(selected);
      if (a) tag.style.transform = `translate3d(${Math.round(a.x)}px, ${Math.round(a.y)}px, 0)`;
    };
    place();
    scene.onFrame(place);
    return () => scene.onFrame(null);
  }, [selected, mode]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (mode !== '3d' || e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    touched.current = true;
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    sceneRef.current?.drag(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    sceneRef.current?.release();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      touched.current = true;
      scene.nudge(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      scene.reset();
    }
  };

  const setExplodeFromUser = (v: number) => {
    touched.current = true;
    setExplode(v);
  };
  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setStatus(t.copied);
    } catch {
      setStatus(t.copyFailed);
    }
  }, [t]);

  const pct = Math.round(explode * 100);
  const price = formatMoney(watchPrice(config), 'USD', lang === 'es' ? 'es-US' : 'en-US');
  const part = selected ? t.part[selected] : null;

  return (
    <section className="lux" aria-labelledby={partsId + '-stage'} data-poster={poster ?? undefined}>
      <div className="lab-wrap lux__grid">
        <div className="lux__stage-col">
          <div
            ref={stageRef}
            className="lux__stage"
            data-mode={mode}
            role="group"
            aria-label={t.stage}
            aria-describedby={hintId}
            tabIndex={mode === '3d' ? 0 : -1}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            <h2 id={partsId + '-stage'} className="lab-visually-hidden">
              {t.stage}
            </h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="lux__poster" src="/images/lab/luxury-assembled.webp" srcSet="/images/lab/luxury-assembled-720.webp 720w, /images/lab/luxury-assembled.webp 1200w" sizes="(min-width: 901px) 660px, 100vw" width={1200} height={1200} alt="" fetchPriority="high" decoding="async" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="lux__poster lux__poster--exploded" src="/images/lab/luxury-exploded.webp" srcSet="/images/lab/luxury-exploded-720.webp 720w, /images/lab/luxury-exploded.webp 1200w" sizes="(min-width: 901px) 660px, 100vw" width={1200} height={1200} alt="" loading="lazy" decoding="async" style={{ opacity: mode === '3d' ? 0 : explode }} />
            <canvas ref={canvasRef} className="lux__canvas" aria-hidden="true" />
            <span ref={tagRef} className="lux__tag" hidden={!selected || mode !== '3d'} aria-hidden="true">
              <i />
              <b>{selected ? String(PARTS.indexOf(selected) + 1).padStart(2, '0') : ''}</b>
              {part?.name}
            </span>
            <p className="lab-visually-hidden" aria-live="polite">
              {t.describe(config, explode)}
            </p>
          </div>
          <div className="lux__explode">
            <label className="lab-label" htmlFor={partsId + '-explode'}>
              <span>{t.explode}</span>
              <output htmlFor={partsId + '-explode'}>{t.explodedAt(pct)}</output>
            </label>
            <input
              id={partsId + '-explode'}
              className="lab-range"
              type="range"
              min={0}
              max={100}
              step={1}
              value={pct}
              aria-valuetext={t.explodedAt(pct)}
              style={{ ['--fill' as string]: `${pct}%` }}
              onChange={(e) => setExplodeFromUser(Number(e.target.value) / 100)}
            />
            <div className="lux__explode-actions">
              <Button variant="secondary" size="m" onClick={() => setExplodeFromUser(explode > 0.5 ? 0 : 1)}>
                {explode > 0.5 ? t.toggleClose : t.toggleOpen}
              </Button>
              {mode === '3d' ? (
                <Button variant="ghost" size="m" onClick={() => sceneRef.current?.reset()}>
                  {t.reset}
                </Button>
              ) : null}
            </div>
          </div>
          <p id={hintId} className="lab-note">
            {mode === 'still' ? t.still : mode === 'loading' ? t.loading : t.stageHint}
          </p>
        </div>

        <div className="lux__panel">
          <div className="lux__parts">
            <h2 className="lux__parts-title" id={partsId}>
              {t.parts}
            </h2>
            <ol className="lux__part-list" aria-labelledby={partsId}>
              {PARTS.map((p, i) => (
                <li key={p}>
                  <button type="button" aria-pressed={selected === p} onClick={() => setSelected((s) => (s === p ? null : p))}>
                    <span className="lux__part-num" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {t.part[p].name}
                  </button>
                </li>
              ))}
            </ol>
            <div className="lux__part-text" aria-live="polite">
              {part ? (
                <>
                  <p className="lux__part-name">{part.name}</p>
                  <p>{part.text}</p>
                </>
              ) : (
                <p>{mode === '3d' ? t.partsHint : t.partsHintStill}</p>
              )}
            </div>
          </div>
          <div className="lab-group lux__options" data-count={CASES.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.caseLabel}</span>
              <b>{t.cases[config.case]}</b>
            </p>
            <Segmented
              label={t.caseLabel}
              value={config.case}
              onChange={(v) => setConfig((c) => ({ ...c, case: v }))}
              options={CASES.map((v) => ({ value: v, label: <><i className="lab-dot" style={{ background: SWATCH.case[v] }} />{t.cases[v]}</> }))}
            />
          </div>
          <div className="lab-group lux__options" data-count={DIALS.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.dialLabel}</span>
              <b>{t.dials[config.dial]}</b>
            </p>
            <Segmented
              label={t.dialLabel}
              value={config.dial}
              onChange={(v) => setConfig((c) => ({ ...c, dial: v }))}
              options={DIALS.map((v) => ({ value: v, label: <><i className="lab-dot" style={{ background: SWATCH.dial[v] }} />{t.dials[v]}</> }))}
            />
          </div>
          <div className="lab-group lux__options" data-count={STRAPS.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.strapLabel}</span>
              <b>{t.straps[config.strap]}</b>
            </p>
            <Segmented
              label={t.strapLabel}
              value={config.strap}
              onChange={(v) => setConfig((c) => ({ ...c, strap: v }))}
              options={STRAPS.map((v) => ({ value: v, label: <><i className="lab-dot" style={{ background: SWATCH.strap[v] }} />{t.straps[v]}</> }))}
            />
          </div>

          <div className="lab-total lux__total">
            <div>
              <p className="lab-label">
                <span>{t.price}</span>
              </p>
              <p className="lab-total__value">{price}</p>
              <p className="lab-total__note">{t.priceNote}</p>
            </div>
            <div className="lux__ref">
              <p className="lab-label">
                <span>{t.reference}</span>
              </p>
              <p className="lab-ref">{watchReference(config)}</p>
              <Button variant="ghost" size="s" onClick={copyLink}>
                {t.copy}
              </Button>
            </div>
          </div>
          <p className="lab-note lux__status" role="status">
            {status}
          </p>

        </div>
      </div>
    </section>
  );
}

function documentReduced(): boolean {
  const m = document.documentElement.dataset.motion;
  if (m === 'reduced') return true;
  if (m === 'full') return false;
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
