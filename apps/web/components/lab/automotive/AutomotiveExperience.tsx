'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Segmented } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';
import {
  AUTOMOTIVE_COPY,
  CALIPERS,
  CALIPER_PRICE,
  CAR_SWATCH,
  DEFAULT_CAR,
  PAINTS,
  PAINT_PRICE,
  ROOFS,
  VIEWS,
  WHEELS,
  WHEEL_PRICE,
  carCode,
  carPrice,
  carQuery,
  parseCar,
  parseView,
  type CarConfig,
  type ViewId,
} from '@/lib/lab/automotive';
import { replaceQuery, useMotionReduced } from '../client';
import { copyCurrentLink, useLabScene, useOrbit } from '../useLabScene';
import { LightControl } from '../LightControl';
import './automotive.css';

/**
 * Boreal GT. The car is drawn in 3D when the device can (car-scene.ts, loaded on demand);
 * otherwise a still image. Every choice is also written out: names, prices and the build code.
 */
export function AutomotiveExperience({ lang }: { lang: Lang }) {
  const t = AUTOMOTIVE_COPY[lang];
  const locale = lang === 'es' ? 'es-US' : 'en-US';
  const reduced = useMotionReduced();
  const [config, setConfigState] = useState<CarConfig>(DEFAULT_CAR);
  const [view, setViewState] = useState<ViewId>('front');
  const [poster, setPoster] = useState(false);
  const [light, setLight] = useState(0);
  const [status, setStatus] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hintId = useId();
  const titleId = useId();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setConfigState(parseCar(params));
    setViewState(parseView(params));
    setPoster(params.has('still'));
  }, []);

  const own = ['paint', 'wheels', 'caliper', 'roof', 'view'];
  const writeLink = (c: CarConfig, v: ViewId) => {
    const q = new URLSearchParams(carQuery(c));
    if (v !== 'front') q.set('view', v);
    replaceQuery(own, q);
  };
  const setConfig = (update: (c: CarConfig) => CarConfig) => {
    const next = update(config);
    setConfigState(next);
    writeLink(next, view);
  };

  const { mode, scene } = useLabScene(stageRef, canvasRef, async (canvas, { tier, reduced, params }) => {
    const { createCarScene } = await import('./car-scene');
    return createCarScene(canvas, { tier, reduced, config: parseCar(params), view: parseView(params), still: params.has('still') });
  });
  const orbit = useOrbit(scene, mode === '3d');

  const setView = (v: ViewId) => {
    setViewState(v);
    scene.current?.setView(v);
    writeLink(config, v);
  };

  useEffect(() => scene.current?.setConfig(config), [config, mode, scene]);
  useEffect(() => scene.current?.setReduced(reduced), [reduced, mode, scene]);
  useEffect(() => scene.current?.setLight(light), [light, mode, scene]);

  const copyLink = useCallback(async () => setStatus((await copyCurrentLink()) ? t.copied : t.copyFailed), [t]);
  // Car prices read in whole dollars.
  const money = (cents: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(cents / 100);
  const extra = (cents: number) => (cents ? `+${money(cents)}` : t.included);

  return (
    <section className="car" aria-labelledby={titleId} data-poster={poster ? '' : undefined}>
      <div className="lab-wrap car__grid">
        <div className="car__stage-col">
          <div
            ref={stageRef}
            className="lab-stage lab-stage--sticky car__stage" data-play
            data-mode={mode}
            role="group"
            aria-label={t.stage}
            aria-describedby={hintId}
            tabIndex={mode === '3d' ? 0 : -1}
            {...orbit}
          >
            <h2 id={titleId} className="lab-visually-hidden">
              {t.stage}
            </h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="lab-stage__poster" src="/images/lab/automotive-front.webp" srcSet="/images/lab/automotive-front-720.webp 720w, /images/lab/automotive-front.webp 1600w" sizes="(min-width: 901px) 900px, 100vw" width={1600} height={1000} alt="" fetchPriority="high" decoding="async" />
            <canvas ref={canvasRef} className="lab-stage__canvas" aria-hidden="true" />
            <p className="lab-visually-hidden" aria-live="polite">
              {t.describe(config, view)}
            </p>
          </div>
          <div className="car__views">
            {mode === 'still' ? null : (
              <Segmented label={t.view} value={view} onChange={setView} options={VIEWS.map((v) => ({ value: v, label: t.views[v] }))} />
            )}
            <p id={hintId} className="lab-note">
              {mode === 'still' ? t.still : mode === 'loading' ? t.loading : t.stageHint}
            </p>
          </div>
        </div>

        <div className="car__panel">
          <div className="lab-group car__paint">
            <p className="lab-label" aria-hidden="true">
              <span>{t.paint}</span>
              <b>{t.paints[config.paint]}</b>
            </p>
            <div className="car__swatches">
              <Segmented
                label={t.paint}
                value={config.paint}
                onChange={(v) => setConfig((c) => ({ ...c, paint: v }))}
                options={PAINTS.map((v) => ({
                  value: v,
                  label: (
                    <>
                      <i className="car__chip" style={{ background: CAR_SWATCH.paint[v] }} />
                      <span className="lab-visually-hidden">
                        {t.paints[v]}, {extra(PAINT_PRICE[v])}
                      </span>
                    </>
                  ),
                }))}
              />
            </div>
            <p className="car__note">
              {t.paintNotes[config.paint]} <span className="car__extra">{extra(PAINT_PRICE[config.paint])}</span>
            </p>
          </div>

          <div className="lab-group lab-options car__list" data-count={WHEELS.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.wheels}</span>
              <b>{t.wheelNames[config.wheels]}</b>
            </p>
            <Segmented
              label={t.wheels}
              value={config.wheels}
              onChange={(v) => setConfig((c) => ({ ...c, wheels: v }))}
              options={WHEELS.map((v) => ({
                value: v,
                label: (
                  <>
                    <span className="car__opt-name">{t.wheelNames[v]}</span>
                    <span className="car__opt-price">{extra(WHEEL_PRICE[v])}</span>
                  </>
                ),
              }))}
            />
          </div>

          <div className="lab-group lab-options car__list" data-count={CALIPERS.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.caliper}</span>
              <b>{t.calipers[config.caliper]}</b>
            </p>
            <Segmented
              label={t.caliper}
              value={config.caliper}
              onChange={(v) => setConfig((c) => ({ ...c, caliper: v }))}
              options={CALIPERS.map((v) => ({
                value: v,
                label: (
                  <>
                    <span className="car__opt-name">
                      <i className="lab-dot" style={{ background: CAR_SWATCH.caliper[v] }} />
                      {t.calipers[v]}
                    </span>
                    <span className="car__opt-price">{extra(CALIPER_PRICE[v])}</span>
                  </>
                ),
              }))}
            />
          </div>

          <div className="lab-group lab-options" data-count={ROOFS.length}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.roof}</span>
              <b>{t.roofs[config.roof]}</b>
            </p>
            <Segmented
              label={t.roof}
              value={config.roof}
              onChange={(v) => setConfig((c) => ({ ...c, roof: v }))}
              options={ROOFS.map((v) => ({
                value: v,
                label: (
                  <>
                    <i className="lab-dot" style={{ background: v === 'body' ? CAR_SWATCH.paint[config.paint] : CAR_SWATCH.roof.glass }} />
                    {t.roofs[v]}
                  </>
                ),
              }))}
            />
          </div>
          {mode === '3d' ? <LightControl lang={lang} value={light} onChange={setLight} onSweep={() => scene.current?.sweepLight()} reduced={reduced} /> : null}

          <div className="lab-total car__total" data-play>
            <div>
              <p className="lab-label">
                <span>{t.price}</span>
              </p>
              <p className="lab-total__value">{money(carPrice(config))}</p>
              <p className="lab-total__note">{t.priceNote}</p>
            </div>
            <div className="car__code">
              <p className="lab-label">
                <span>{t.code}</span>
              </p>
              <p className="lab-ref">{carCode(config)}</p>
              <Button variant="ghost" size="s" onClick={copyLink}>
                {t.copy}
              </Button>
            </div>
          </div>
          <p className="lab-note car__status" role="status">
            {status}
          </p>

          <div className="car__specs">
            <h3 className="car__specs-title">{t.specs}</h3>
            <dl>
              {t.specList.map(([k, v]) => (
                <div key={k} className="car__spec">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
