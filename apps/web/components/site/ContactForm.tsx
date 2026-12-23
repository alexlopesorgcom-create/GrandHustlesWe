'use client';

import { useEffect, useState } from 'react';
import { Button, Field, Notice, Segmented } from '@shinovare/design-system/react';
import { INDUSTRIES, type IndustryId } from '@shinovare/core/client';
import { api, ApiError } from '@/lib/client/api';
import type { Lang } from '@/lib/content/site';

type Kind = 'demo' | 'consulting' | 'project' | 'contact';
interface LeadResult {
  reference: string;
  stored: boolean;
  persistent: boolean;
  notification: 'sent' | 'not_configured' | 'failed';
}

const BUDGETS = ['< 1,000 USD', '1,000 – 3,000 USD', '3,000 – 7,000 USD', '7,000 – 15,000 USD', '> 15,000 USD'];

/** 07 CONNECTION — every message on screen describes what really happened to the request. */
export function ContactForm({ lang }: { lang: Lang }) {
  const t = (es: string, en: string) => (lang === 'es' ? es : en);
  const [kind, setKind] = useState<Kind>('project');
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', industry: '', budget: '', language: lang, message: '', consent: false, website: '' });
  const [estimate, setEstimate] = useState<Record<string, unknown> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string; result?: LeadResult } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => {
      try {
        const raw = sessionStorage.getItem('shv:estimate');
        if (raw) setEstimate(JSON.parse(raw));
      } catch {
        /* ignore */
      }
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  // Checked in the browser first so a typo never costs one of the 5 requests per hour the server allows.
  // The server validates again and stays the authority.
  const validate = () => {
    const v: Record<string, string> = {};
    if (form.name.trim().length < 2) v.name = t('Escribe tu nombre', 'Enter your name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) v.email = t('Correo no válido', 'Invalid email');
    if (form.phone.trim().length > 32) v.phone = t('Máximo 32 caracteres', '32 characters at most');
    if (!form.consent) v.consent = t('Necesitamos tu autorización para responderte', 'We need your permission to reply');
    return v;
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const invalid = validate();
    if (Object.keys(invalid).length > 0) {
      setErrors(invalid);
      setStatus({ tone: 'danger', text: t('Revisa los campos marcados. No se ha enviado nada.', 'Check the highlighted fields. Nothing was sent.') });
      requestAnimationFrame(() => formEl.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setBusy(true);
    setErrors({});
    setStatus(null);
    try {
      const result = await api<LeadResult>('/api/leads', { body: { kind, ...form, configuration: estimate } });
      setStatus({ tone: 'success', text: '', result });
      sessionStorage.removeItem('shv:estimate');
      setEstimate(null);
      setForm((f) => ({ ...f, message: '' }));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.details?.fields ?? {});
        setStatus({ tone: err.status === 429 ? 'warning' : 'danger', text: err.status === 429 ? t('Demasiadas solicitudes desde tu conexión. Inténtalo más tarde.', 'Too many requests from your connection. Try again later.') : err.message });
      } else setStatus({ tone: 'danger', text: t('No se pudo enviar.', 'Could not send.') });
    } finally {
      setBusy(false);
    }
  };

  const r = status?.result;
  return (
    <div className="site-contact">
      <form onSubmit={submit} noValidate aria-describedby="contact-status">
        <Segmented
          label={t('Tipo de solicitud', 'Request type')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'project', label: t('Crear un proyecto', 'Start a project') },
            { value: 'demo', label: t('Solicitar demo', 'Request a demo') },
            { value: 'consulting', label: t('Consultoría', 'Consulting') },
            { value: 'contact', label: t('Contacto', 'Contact') },
          ]}
        />
        <div className="site-grid-2">
          <Field label={t('Nombre', 'Name')} error={errors.name}>
            {(p) => <input {...p} className="shv-input" autoComplete="name" required value={form.name} onChange={set('name')} />}
          </Field>
          <Field label={t('Correo', 'Email')} error={errors.email}>
            {(p) => <input {...p} className="shv-input" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />}
          </Field>
          <Field label={t('Teléfono', 'Phone')} optional={t('opcional', 'optional')} error={errors.phone}>
            {(p) => <input {...p} className="shv-input" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />}
          </Field>
          <Field label={t('Empresa', 'Company')} optional={t('opcional', 'optional')} error={errors.company}>
            {(p) => <input {...p} className="shv-input" autoComplete="organization" value={form.company} onChange={set('company')} />}
          </Field>
          <Field label={t('Industria', 'Industry')} error={errors.industry}>
            {(p) => (
              <select {...p} className="shv-select" value={form.industry} onChange={set('industry')}>
                <option value="">{t('Selecciona…', 'Select…')}</option>
                {(Object.keys(INDUSTRIES) as IndustryId[]).map((k) => (
                  <option key={k} value={k}>
                    {INDUSTRIES[k][lang]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t('Presupuesto', 'Budget')} optional={t('opcional', 'optional')} error={errors.budget}>
            {(p) => (
              <select {...p} className="shv-select" value={form.budget} onChange={set('budget')}>
                <option value="">{t('Aún no lo sé', 'Not sure yet')}</option>
                {BUDGETS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field label={t('Idioma de preferencia', 'Preferred language')} error={errors.language}>
          {(p) => (
            <select {...p} className="shv-select" value={form.language} onChange={set('language')}>
              <option value="es" lang="es">
                Español
              </option>
              <option value="en">English</option>
            </select>
          )}
        </Field>
        <Field label={t('Cuéntanos tu idea', 'Tell us your idea')} error={errors.message}>
          {(p) => <textarea {...p} className="shv-textarea" rows={5} maxLength={3000} value={form.message} onChange={set('message')} />}
        </Field>
        {estimate ? (
          <Notice tone="info">
            {t('Se adjuntará tu estimación del configurador.', 'Your estimator result will be attached.')}{' '}
            <button type="button" className="site-linkish" style={{ textDecoration: 'underline' }} onClick={() => (sessionStorage.removeItem('shv:estimate'), setEstimate(null))}>
              {t('Quitar', 'Remove')}
            </button>
          </Notice>
        ) : null}
        <div className="site-hp" aria-hidden="true">
          <label>
            Website <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
          </label>
        </div>
        <label className="shv-check">
          <input type="checkbox" checked={form.consent} onChange={set('consent')} aria-invalid={errors.consent ? true : undefined} aria-describedby={errors.consent ? 'consent-err' : undefined} />
          <span>{t('Autorizo a SHINOVARE a guardar estos datos para responder a mi solicitud.', 'I authorise SHINOVARE to store this data to answer my request.')}</span>
        </label>
        {errors.consent ? (
          <p id="consent-err" className="shv-field__error">
            {errors.consent}
          </p>
        ) : null}
        <div>
          <Button type="submit" size="l" arrow loading={busy}>
            {t('Enviar solicitud', 'Send request')}
          </Button>
        </div>
        <div id="contact-status" aria-live="polite">
          {status && status.tone !== 'success' ? <Notice tone={status.tone}>{status.text}</Notice> : null}
          {r ? (
            <Notice tone={r.stored ? 'success' : 'warning'}>
              {r.stored ? (
                <>
                  <strong>{t('Solicitud guardada', 'Request stored')}</strong> — {t('referencia', 'reference')} <span className="shv-mono">{r.reference}</span>.{' '}
                  {r.notification === 'sent'
                    ? t('También enviamos un aviso por correo al equipo.', 'We also emailed the team.')
                    : r.notification === 'failed'
                      ? t('El aviso por correo al equipo falló; la solicitud está guardada y aparecerá en el panel de prospectos.', 'The email notice to the team failed; the request is stored and will appear in the prospects panel.')
                      : t('El aviso por correo no está configurado: el equipo la verá en el panel de prospectos.', 'Email notification is not configured: the team will see it in the prospects panel.')}{' '}
                  {!r.persistent
                    ? t('Atención: este entorno de demostración usa una base de datos temporal y la solicitud puede borrarse al reiniciar el servidor.', 'Note: this demo environment uses a temporary database and the request may be erased when the server restarts.')
                    : null}
                </>
              ) : (
                t('No se guardó la solicitud.', 'The request was not stored.')
              )}
            </Notice>
          ) : null}
        </div>
      </form>
      <aside className="site-contact__aside">
        <p className="shv-eyebrow" style={{ margin: 0 }}>
          {t('Qué pasa después', 'What happens next')}
        </p>
        <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
          <li>{t('Tu solicitud queda registrada con una referencia.', 'Your request is recorded with a reference.')}</li>
          <li>{t('El equipo la revisa en SHINOVARE Control → Prospectos.', 'The team reviews it in SHINOVARE Control → Prospects.')}</li>
          <li>{t('Respondemos en el idioma que elegiste.', 'We reply in the language you chose.')}</li>
        </ol>
        <p style={{ margin: 0 }}>{t('No compartimos tus datos con terceros ni los usamos para publicidad.', 'We do not share your data with third parties or use it for advertising.')}</p>
      </aside>
    </div>
  );
}
