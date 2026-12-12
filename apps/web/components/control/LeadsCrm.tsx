'use client';

import { useMemo, useState } from 'react';
import { LEAD_KIND_LABELS, LEAD_STATUS_LABELS, LEAD_STATUSES, type LeadStatus } from '@shinovare/core/client';
import { Button, Tone, useToast } from '@shinovare/design-system/react';
import { api, ApiError } from '@/lib/client/api';
import { ProposalGenerator, type ProposalSeed } from './Proposal';
import { useStoreTime } from './time';

export interface LeadDto {
  id: string;
  kind: keyof typeof LEAD_KIND_LABELS;
  name: string;
  email: string;
  phone: string;
  company: string;
  industry: string;
  budget: string;
  language: 'es' | 'en';
  message: string;
  configuration: Record<string, unknown> | null;
  status: LeadStatus;
  notes: string;
  source: string;
  createdAt: string;
}

const TONE: Record<LeadStatus, 'info' | 'warning' | 'success' | 'neutral' | 'danger'> = {
  new: 'info', contacted: 'neutral', qualified: 'warning', proposal: 'warning', won: 'success', lost: 'neutral',
};


function seedFrom(l: LeadDto | null): ProposalSeed {
  if (!l) return { client: '', contact: '', language: 'es' };
  const c = (l.configuration ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
  return {
    leadId: l.id,
    client: l.company || l.name,
    contact: l.name,
    language: l.language,
    industry: typeof c.industry === 'string' ? c.industry : undefined,
    modules: Array.isArray(c.modules) ? c.modules.filter((m): m is string => typeof m === 'string') : undefined,
    locations: num(c.locations),
    products: num(c.products),
    languages: num(c.languages),
    urgency: typeof c.urgency === 'string' ? c.urgency : undefined,
  };
}

/** SHINOVARE's own prospect pipeline. Leads only come from the real contact form — none are seeded. */
export function LeadsCrm({ initial }: { initial: LeadDto[] }) {
  const toast = useToast();
  const { dateTime: when } = useStoreTime();
  const [leads, setLeads] = useState(initial);
  const [filter, setFilter] = useState<LeadStatus | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(initial[0]?.id ?? null);
  const [notes, setNotes] = useState(initial[0]?.notes ?? '');
  const [proposalFor, setProposalFor] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const shown = useMemo(() => (filter === 'all' ? leads : leads.filter((l) => l.status === filter)), [leads, filter]);
  const open = leads.find((l) => l.id === openId) ?? null;
  const counts = useMemo(() => Object.fromEntries(LEAD_STATUSES.map((s) => [s, leads.filter((l) => l.status === s).length])) as Record<LeadStatus, number>, [leads]);

  const select = (l: LeadDto) => {
    setOpenId(l.id);
    setNotes(l.notes);
    setProposalFor(undefined);
  };

  const patch = async (l: LeadDto, body: { status?: LeadStatus; notes?: string }, ok: string) => {
    setBusy(true);
    try {
      await api(`/api/control/leads/${l.id}`, { method: 'PATCH', body });
      setLeads((x) => x.map((y) => (y.id === l.id ? { ...y, ...body } : y)));
      toast(ok, 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo guardar.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const proposalSeed = proposalFor === undefined ? null : seedFrom(proposalFor ? leads.find((l) => l.id === proposalFor) ?? null : null);

  return (
    <>
      <div className="ctl-toolbar">
        <div className="ctl-filters" role="group" aria-label="Filtrar por estado">
          <button type="button" className="shv-chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            <span className="shv-chip__mark" aria-hidden="true" />
            Todos · {leads.length}
          </button>
          {LEAD_STATUSES.map((s) => (
            <button key={s} type="button" className="shv-chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>
              <span className="shv-chip__mark" aria-hidden="true" />
              {LEAD_STATUS_LABELS[s]} · {counts[s]}
            </button>
          ))}
        </div>
        <Button size="s" variant="secondary" onClick={() => setProposalFor(null)}>
          Nueva propuesta en blanco
        </Button>
      </div>

      {proposalSeed ? (
        <section className="ctl-card" aria-label="Generador de propuestas">
          <header className="ctl-card__head">
            <h2>Generador de propuestas{proposalSeed.client ? ` · ${proposalSeed.client}` : ''}</h2>
            <button type="button" className="ctl-link" onClick={() => setProposalFor(undefined)}>
              Cerrar
            </button>
          </header>
          <ProposalGenerator
            key={proposalFor ?? 'blank'}
            seed={proposalSeed}
            onSent={proposalSeed.leadId ? () => { const l = leads.find((x) => x.id === proposalSeed.leadId); if (l) void patch(l, { status: 'proposal' }, 'Estado: propuesta enviada.'); } : undefined}
          />
        </section>
      ) : null}

      {leads.length === 0 ? (
        <p className="ctl-empty">
          Aún no hay prospectos. Aparecen aquí cuando alguien envía el formulario de contacto del sitio. No se crean prospectos de ejemplo.
        </p>
      ) : (
        <div className="ctl-crm">
          <ul className="ctl-crm__list" aria-label="Prospectos">
            {shown.map((l) => (
              <li key={l.id}>
                <button type="button" className="ctl-crm__item" aria-current={l.id === openId || undefined} onClick={() => select(l)}>
                  <span className="ctl-crm__name">{l.company || l.name}</span>
                  <span className="ctl-muted">
                    {LEAD_KIND_LABELS[l.kind]} · {when(l.createdAt)}
                  </span>
                  <Tone tone={TONE[l.status]}>{LEAD_STATUS_LABELS[l.status]}</Tone>
                </button>
              </li>
            ))}
            {!shown.length ? <li className="ctl-empty">Ninguno en este estado.</li> : null}
          </ul>
          {open ? (
            <article className="ctl-card ctl-crm__detail" aria-label={`Prospecto ${open.name}`}>
              <header className="ctl-card__head">
                <h2>{open.name}</h2>
                <select className="shv-select ctl-status-select" aria-label="Estado del prospecto" value={open.status} disabled={busy} onChange={(e) => patch(open, { status: e.target.value as LeadStatus }, 'Estado actualizado.')}>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {LEAD_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </header>
              <dl className="ctl-dl">
                {open.company ? (<><dt>Negocio</dt><dd>{open.company}</dd></>) : null}
                <dt>Correo</dt>
                <dd><a className="ctl-link" href={`mailto:${open.email}`}>{open.email}</a></dd>
                {open.phone ? (<><dt>Teléfono</dt><dd><a className="ctl-link" href={`tel:${open.phone.replace(/[^\d+]/g, '')}`}>{open.phone}</a></dd></>) : null}
                {open.industry ? (<><dt>Industria</dt><dd>{open.industry}</dd></>) : null}
                {open.budget ? (<><dt>Presupuesto</dt><dd>{open.budget}</dd></>) : null}
                <dt>Idioma</dt>
                <dd>{open.language === 'es' ? 'Español' : 'English'}</dd>
                <dt>Origen</dt>
                <dd>{open.source}</dd>
              </dl>
              {open.message ? <blockquote className="ctl-gift">{open.message}</blockquote> : null}
              {open.configuration ? <p className="ctl-muted ctl-small">Incluye una configuración del estimador del sitio; el generador la usa como punto de partida.</p> : null}
              <label className="ctl-label">
                <span>Notas internas</span>
                <textarea className="shv-textarea" rows={4} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
              <div className="ctl-row-actions">
                <Button size="s" variant="secondary" disabled={busy || notes === open.notes} onClick={() => patch(open, { notes }, 'Notas guardadas.')}>
                  Guardar notas
                </Button>
                <Button size="s" onClick={() => setProposalFor(open.id)}>
                  Generar propuesta
                </Button>
              </div>
            </article>
          ) : null}
        </div>
      )}
    </>
  );
}
