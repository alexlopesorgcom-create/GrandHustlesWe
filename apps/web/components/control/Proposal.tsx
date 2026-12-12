'use client';

import { useMemo, useState } from 'react';
import {
  estimateProject,
  INDUSTRIES,
  MODULES,
  PLANS,
  type IndustryId,
  type ModuleId,
} from '@shinovare/core/client';
import { Button, Segmented, useToast } from '@shinovare/design-system/react';
import { useStoreTime } from './time';

export interface ProposalSeed {
  leadId?: string;
  client: string;
  contact: string;
  language: 'es' | 'en';
  industry?: string;
  modules?: string[];
  locations?: number;
  products?: number;
  languages?: number;
  urgency?: string;
}

const MODULE_IDS = Object.keys(MODULES) as ModuleId[];
const INDUSTRY_IDS = Object.keys(INDUSTRIES) as IndustryId[];
const usd = (n: number, lang: 'es' | 'en') => new Intl.NumberFormat(lang === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

/**
 * Proposal generator. It only uses what the prospect told us plus the documented estimator and
 * plan ranges — it never adds results, testimonials or statistics. Output is an editable draft.
 */
export function ProposalGenerator({ seed, onSent }: { seed: ProposalSeed; onSent?: () => void }) {
  const toast = useToast();
  const clock = useStoreTime();
  const [lang, setLang] = useState<'es' | 'en'>(seed.language);
  const [client, setClient] = useState(seed.client);
  const [industry, setIndustry] = useState<IndustryId>(INDUSTRY_IDS.includes(seed.industry as IndustryId) ? (seed.industry as IndustryId) : 'other');
  const [modules, setModules] = useState<ModuleId[]>(
    (seed.modules ?? []).filter((m): m is ModuleId => MODULE_IDS.includes(m as ModuleId)).length
      ? (seed.modules as ModuleId[]).filter((m) => MODULE_IDS.includes(m))
      : ['website'],
  );
  const [locations, setLocations] = useState(Math.min(Math.max(seed.locations ?? 1, 1), 50));
  const [products, setProducts] = useState(Math.min(Math.max(seed.products ?? 20, 0), 100_000));
  const [languages, setLanguages] = useState<1 | 2>(seed.languages === 2 ? 2 : 1);
  const [urgency, setUrgency] = useState<'standard' | 'priority'>(seed.urgency === 'priority' ? 'priority' : 'standard');

  const est = useMemo(() => estimateProject({ industry, modules, locations, products, languages, urgency }), [industry, modules, locations, products, languages, urgency]);
  const plan = PLANS.find((p) => p.id === est.plan)!;
  const t = (es: string, en: string) => (lang === 'es' ? es : en);

  const text = useMemo(() => {
    const who = client.trim() || t('[nombre del negocio]', '[business name]');
    const today = clock.format(new Date(), { dateStyle: 'long' }, lang === 'es' ? 'es-US' : 'en-US');
    const valid = clock.format(new Date(Date.now() + 30 * 86_400_000), { dateStyle: 'long' }, lang === 'es' ? 'es-US' : 'en-US');
    const price = plan.priceMonthlyUsd
      ? plan.priceMonthlyUsd.min === plan.priceMonthlyUsd.max
        ? `${usd(plan.priceMonthlyUsd.min, lang)} ${t('al mes', 'per month')}`
        : `${usd(plan.priceMonthlyUsd.min, lang)}–${usd(plan.priceMonthlyUsd.max, lang)} ${t('al mes, según alcance', 'per month, depending on scope')}`
      : t('cotización personalizada', 'custom quote');
    const setup = est.starterEligible
      ? t('Desarrollo incluido (propuesta sujeta a elegibilidad y a un plazo mínimo de 12 meses).', 'Development included (subject to eligibility and a 12-month minimum term).')
      : `${usd(est.setupUsd.low, lang)} – ${usd(est.setupUsd.high, lang)}`;
    const L = plan.limits;
    const limits = [
      L.supportHoursPerMonth !== null && t(`${L.supportHoursPerMonth} h de soporte al mes`, `${L.supportHoursPerMonth} support hours per month`),
      L.changeRequestsPerMonth !== null && t(`${L.changeRequestsPerMonth} solicitudes de cambio al mes`, `${L.changeRequestsPerMonth} change requests per month`),
      L.products !== null && t(`hasta ${L.products} productos`, `up to ${L.products} products`),
      L.locations !== null && t(`hasta ${L.locations} sucursales`, `up to ${L.locations} locations`),
    ].filter(Boolean);
    const lines = [
      t(`PROPUESTA — ${who}`, `PROPOSAL — ${who}`),
      `SHINOVARE Group · ${today}`,
      seed.contact ? t(`Para: ${seed.contact}`, `To: ${seed.contact}`) : '',
      '',
      t('1. Lo que entendimos', '1. What we understood'),
      t(
        `Un proyecto para ${INDUSTRIES[industry].es.toLowerCase()} con ${locations} ${locations === 1 ? 'sucursal' : 'sucursales'}, alrededor de ${products} productos y ${languages === 2 ? 'dos idiomas' : 'un idioma'}. Lo confirmamos juntos en el diagnóstico.`,
        `A project for a ${INDUSTRIES[industry].en.toLowerCase()} business with ${locations} ${locations === 1 ? 'location' : 'locations'}, around ${products} products and ${languages === 2 ? 'two languages' : 'one language'}. We confirm it together in the discovery call.`,
      ),
      '',
      t('2. Alcance propuesto', '2. Proposed scope'),
      ...modules.map((m) => `• ${MODULES[m][lang]}`),
      '',
      t('3. Inversión orientativa', '3. Indicative investment'),
      `${t('Implementación', 'Implementation')}: ${setup}`,
      `${t('Plan recomendado', 'Recommended plan')}: ${plan.name} — ${price}`,
      `${t('Incluye', 'Includes')}: ${plan.includes[lang].join('; ')}.`,
      limits.length ? `${t('Límites del plan', 'Plan limits')}: ${limits.join(', ')}.` : t('Límites: se definen por contrato.', 'Limits: defined by contract.'),
      '',
      t('4. Calendario estimado', '4. Estimated timeline'),
      est.weeks.high
        ? t(`${est.weeks.low}–${est.weeks.high} semanas desde la aprobación del alcance${urgency === 'priority' ? ' (prioritario)' : ''}.`, `${est.weeks.low}–${est.weeks.high} weeks from scope approval${urgency === 'priority' ? ' (priority)' : ''}.`)
        : t('Se define en el diagnóstico.', 'Defined in the discovery call.'),
      '',
      t('5. No incluido', '5. Not included'),
      t('• Comisiones de procesamiento de pagos (las cobra Stripe o Square directamente).', '• Payment processing fees (charged directly by Stripe or Square).'),
      ...(modules.includes('mobileApp') ? [t('• Cuentas de desarrollador de App Store y Google Play (a nombre del cliente).', '• App Store and Google Play developer accounts (in the client’s name).')] : []),
      ...(modules.includes('ai') ? [t('• Consumo de modelos de IA, facturado según uso real.', '• AI model usage, billed at actual consumption.')] : []),
      ...(modules.includes('configurator3d') ? [t('• Modelos 3D de producto, si no existen con licencia.', '• 3D product models, if no licensed models exist.')] : []),
      '',
      t('6. Próximos pasos', '6. Next steps'),
      t('1) Diagnóstico de 30 minutos. 2) Alcance y precio cerrados por escrito. 3) Contrato y calendario. 4) Inicio.', '1) 30-minute discovery call. 2) Fixed scope and price in writing. 3) Contract and schedule. 4) Kick-off.'),
      '',
      t(`Cifras orientativas, válidas hasta el ${valid}. No constituyen un contrato.`, `Indicative figures, valid until ${valid}. This is not a contract.`),
    ];
    return lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, client, industry, modules, locations, products, languages, urgency, est, plan, seed.contact, clock]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t('Propuesta copiada.', 'Proposal copied.'), 'success');
    } catch {
      toast(t('No se pudo copiar: selecciona el texto manualmente.', 'Could not copy: select the text manually.'), 'warning');
    }
  };

  return (
    <div className="ctl-proposal">
      <div className="ctl-proposal__form">
        <Segmented
          label="Idioma de la propuesta"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'es', label: 'Español' },
            { value: 'en', label: 'English' },
          ]}
        />
        <label className="ctl-label">
          <span>Negocio</span>
          <input className="shv-input" value={client} onChange={(e) => setClient(e.target.value)} maxLength={160} />
        </label>
        <label className="ctl-label">
          <span>Industria</span>
          <select className="shv-select" value={industry} onChange={(e) => setIndustry(e.target.value as IndustryId)}>
            {INDUSTRY_IDS.map((i) => (
              <option key={i} value={i}>
                {INDUSTRIES[i].es}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="ctl-modules">
          <legend>Módulos</legend>
          {MODULE_IDS.map((m) => (
            <label key={m} className="shv-check">
              <input type="checkbox" checked={modules.includes(m)} onChange={(e) => setModules((x) => (e.target.checked ? [...x, m] : x.filter((y) => y !== m)))} />
              {MODULES[m].es}
            </label>
          ))}
        </fieldset>
        <div className="ctl-row">
          <label className="ctl-label">
            <span>Sucursales</span>
            <input className="shv-input" type="number" min={1} max={50} value={locations} onChange={(e) => setLocations(Math.min(Math.max(Number(e.target.value) || 1, 1), 50))} />
          </label>
          <label className="ctl-label">
            <span>Productos</span>
            <input className="shv-input" type="number" min={0} max={100000} value={products} onChange={(e) => setProducts(Math.min(Math.max(Number(e.target.value) || 0, 0), 100_000))} />
          </label>
        </div>
        <div className="ctl-checks">
          <label className="shv-check">
            <input type="checkbox" checked={languages === 2} onChange={(e) => setLanguages(e.target.checked ? 2 : 1)} /> Sitio bilingüe
          </label>
          <label className="shv-check">
            <input type="checkbox" checked={urgency === 'priority'} onChange={(e) => setUrgency(e.target.checked ? 'priority' : 'standard')} /> Entrega prioritaria
          </label>
        </div>
      </div>
      <div className="ctl-proposal__doc">
        <pre className="ctl-proposal__text" aria-label="Texto de la propuesta" tabIndex={0}>
          {text}
        </pre>
        <div className="ctl-proposal__actions">
          <Button size="s" onClick={copy}>
            {t('Copiar texto', 'Copy text')}
          </Button>
          <Button size="s" variant="secondary" onClick={() => window.print()}>
            {t('Imprimir o guardar PDF', 'Print or save PDF')}
          </Button>
          {seed.leadId && onSent ? (
            <Button size="s" variant="ghost" onClick={onSent}>
              Marcar como propuesta enviada
            </Button>
          ) : null}
        </div>
        {est.notes.length ? <p className="ctl-muted ctl-small">{est.notes.join(' ')}</p> : null}
      </div>
    </div>
  );
}
