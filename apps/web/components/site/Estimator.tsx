'use client';

import { useMemo, useState } from 'react';
import { Chip, Field, Segmented, Notice } from '@shinovare/design-system/react';
import { INDUSTRIES, MODULES, PLANS, estimateProject, type IndustryId, type ModuleId } from '@shinovare/core/client';
import type { Lang } from '@/lib/content/site';
import { AnimatedNumber } from './AnimatedNumber';

const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

export function Estimator({ lang, title }: { lang: Lang; title: string }) {
  const t = (es: string, en: string) => (lang === 'es' ? es : en);
  const [industry, setIndustry] = useState<IndustryId>('florist');
  const [modules, setModules] = useState<ModuleId[]>(['website', 'storefront', 'control']);
  const [languages, setLanguages] = useState<'1' | '2'>('2');
  const [locations, setLocations] = useState(1);
  const [products, setProducts] = useState(40);
  const [urgency, setUrgency] = useState<'standard' | 'priority'>('standard');
  const est = useMemo(
    () => estimateProject({ industry, modules, languages: Number(languages) as 1 | 2, locations, products, urgency }),
    [industry, modules, languages, locations, products, urgency],
  );
  const plan = PLANS.find((p) => p.id === est.plan)!;
  const toggle = (m: ModuleId) => setModules((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));
  return (
    <div className="site-estimator">
      <form className="shv-panel" style={{ padding: 'clamp(20px, 3vw, 32px)', display: 'grid', gap: 20 }} onSubmit={(e) => e.preventDefault()} aria-label={title}>
        <h3 className="shv-heading-m">{title}</h3>
        <Field label={t('Industria', 'Industry')}>
          {(p) => (
            <select {...p} className="shv-select" value={industry} onChange={(e) => setIndustry(e.target.value as IndustryId)}>
              {(Object.keys(INDUSTRIES) as IndustryId[]).map((k) => (
                <option key={k} value={k}>
                  {INDUSTRIES[k][lang]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}>
          <legend className="shv-field__label" style={{ marginBottom: 10 }}>
            {t('Módulos', 'Modules')}
          </legend>
          <div className="site-estimator__chips">
            {(Object.keys(MODULES) as ModuleId[]).map((m) => (
              <Chip key={m} pressed={modules.includes(m)} onToggle={() => toggle(m)}>
                {MODULES[m][lang]}
              </Chip>
            ))}
          </div>
        </fieldset>
        <div className="site-grid-2">
          <Segmented label={t('Idiomas', 'Languages')} value={languages} onChange={setLanguages} options={[{ value: '1', label: t('Uno', 'One') }, { value: '2', label: t('Español + inglés', 'Spanish + English') }]} />
          <Segmented label={t('Urgencia', 'Urgency')} value={urgency} onChange={setUrgency} options={[{ value: 'standard', label: t('Estándar', 'Standard') }, { value: 'priority', label: t('Prioritaria', 'Priority') }]} />
        </div>
        <div className="site-grid-2">
          <Field label={`${t('Sucursales', 'Locations')}: ${locations}`}>
            {(p) => <input {...p} type="range" min={1} max={10} value={locations} onChange={(e) => setLocations(Number(e.target.value))} />}
          </Field>
          <Field label={`${t('Productos', 'Products')}: ${products}`}>
            {(p) => <input {...p} type="range" min={0} max={1000} step={10} value={products} onChange={(e) => setProducts(Number(e.target.value))} />}
          </Field>
        </div>
      </form>
      <aside className="site-estimator__result" aria-live="polite" aria-label={t('Resultado de la estimación', 'Estimate result')}>
        <p className="shv-eyebrow" style={{ margin: 0 }}>
          {t('Estimación orientativa', 'Indicative estimate')}
        </p>
        <p className="site-estimator__figure">
          {est.starterEligible ? (
            t('Desarrollo bonificado', 'Gifted development')
          ) : (
            <>
              <AnimatedNumber value={est.setupUsd.low} format={usd} /> – <AnimatedNumber value={est.setupUsd.high} format={usd} />
            </>
          )}
          <small>{t('Inversión inicial', 'Initial investment')}</small>
        </p>
        <div className="site-grid-2">
          <p className="site-estimator__figure" style={{ fontSize: 26 }}>
            <AnimatedNumber value={est.hours.low} />–<AnimatedNumber value={est.hours.high} /> h<small>{t('Horas de trabajo', 'Work hours')}</small>
          </p>
          <p className="site-estimator__figure" style={{ fontSize: 26 }}>
            <AnimatedNumber value={est.weeks.low} />–<AnimatedNumber value={est.weeks.high} />
            <small>{t('Semanas', 'Weeks')}</small>
          </p>
        </div>
        <p style={{ margin: 0 }}>
          {t('Plan sugerido', 'Suggested plan')}: <strong>{plan.name}</strong>{' '}
          <span style={{ color: 'var(--ink-muted)' }}>{plan.priceMonthlyUsd ? `${usd(plan.priceMonthlyUsd.min)}${plan.priceMonthlyUsd.max !== plan.priceMonthlyUsd.min ? `–${usd(plan.priceMonthlyUsd.max)}` : ''}/${t('mes', 'mo')}` : t('a medida', 'custom')}</span>
        </p>
        {est.notes.length ? (
          <ul className="shv-small" style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-muted)', display: 'grid', gap: 4 }}>
            {est.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
        <Notice tone="info">{t('No es una cotización: la propuesta final depende del alcance validado contigo.', 'Not a quote: the final proposal depends on the scope we validate with you.')}</Notice>
        <a className="shv-btn" data-variant="primary" data-size="m" href={lang === 'es' ? '#contacto' : '#contact'} onClick={() => sessionStorage.setItem('shv:estimate', JSON.stringify({ industry, modules, languages, locations, products, urgency, plan: est.plan }))}>
          <span className="shv-btn__face">{t('Enviar con mi solicitud', 'Attach to my request')} →</span>
        </a>
      </aside>
    </div>
  );
}
