import { z } from 'zod';
import type { Database } from '@shinovare/database';
import { withTenant, UUID_RE } from '@shinovare/database';
import { cleanText } from '@shinovare/security';
import { fromZod, NotFoundError } from '../errors';
import { requirePermission, type TenantContext } from '../permissions';
import { audit } from './audit';

export const LEAD_KINDS = ['demo', 'consulting', 'project', 'contact'] as const;
export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const leadInputSchema = z.object({
  kind: z.enum(LEAD_KINDS),
  name: z.string().trim().min(2, 'Escribe tu nombre').max(120),
  email: z.string().trim().toLowerCase().email('Correo no válido').max(200),
  phone: z.string().trim().max(32).optional().default(''),
  company: z.string().trim().max(160).optional().default(''),
  industry: z.string().trim().max(60).optional().default(''),
  budget: z.string().trim().max(60).optional().default(''),
  language: z.enum(['es', 'en']).default('es'),
  message: z.string().max(3000).optional().default(''),
  configuration: z.record(z.string(), z.unknown()).nullable().optional(),
  consent: z.literal(true, { message: 'Necesitamos tu autorización para responderte' }),
});
export type LeadInput = z.input<typeof leadInputSchema>;

export interface Lead {
  id: string;
  kind: (typeof LEAD_KINDS)[number];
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

export async function createLead(db: Database, platformTenantId: string, raw: unknown, meta: { source?: string; ip?: string } = {}): Promise<{ id: string }> {
  const parsed = leadInputSchema.safeParse(raw);
  if (!parsed.success) throw fromZod(parsed.error);
  const d = parsed.data;
  const config = d.configuration ? JSON.stringify(d.configuration).slice(0, 8000) : null;
  return withTenant(db, platformTenantId, async (tx) => {
    const r = await tx.query<{ id: string }>(
      `insert into leads (tenant_id, kind, name, email, phone, company, industry, budget, language, message, configuration, source)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
      [
        platformTenantId, d.kind, cleanText(d.name, 120), d.email, cleanText(d.phone, 32), cleanText(d.company, 160),
        cleanText(d.industry, 60), cleanText(d.budget, 60), d.language, cleanText(d.message, 3000),
        config && config.length < 8000 ? config : null, meta.source ?? 'website',
      ],
    );
    await audit(tx, { tenantId: platformTenantId, userId: null, ip: meta.ip }, 'lead.created', 'lead', r.rows[0]!.id, { kind: d.kind });
    return r.rows[0]!;
  });
}

type LeadRow = {
  id: string; kind: Lead['kind']; name: string; email: string; phone: string; company: string; industry: string; budget: string;
  language: 'es' | 'en'; message: string; configuration: Record<string, unknown> | null; status: LeadStatus; notes: string;
  source: string; created_at: Date;
};

export async function listLeads(db: Database, ctx: TenantContext): Promise<Lead[]> {
  requirePermission(ctx, 'leads.read');
  const r = await withTenant(db, ctx.tenantId, (tx) =>
    tx.query<LeadRow>(`select * from leads where tenant_id = $1 order by created_at desc limit 500`, [ctx.tenantId]),
  );
  return r.rows.map((x) => ({
    id: x.id, kind: x.kind, name: x.name, email: x.email, phone: x.phone, company: x.company, industry: x.industry,
    budget: x.budget, language: x.language, message: x.message, configuration: x.configuration, status: x.status,
    notes: x.notes, source: x.source, createdAt: new Date(x.created_at).toISOString(),
  }));
}

export async function updateLead(db: Database, ctx: TenantContext, id: string, raw: unknown): Promise<void> {
  requirePermission(ctx, 'leads.manage');
  const parsed = z.object({ status: z.enum(LEAD_STATUSES).optional(), notes: z.string().max(4000).optional() }).safeParse(raw);
  if (!parsed.success) throw fromZod(parsed.error);
  if (!UUID_RE.test(id)) throw new NotFoundError();
  await withTenant(db, ctx.tenantId, async (tx) => {
    const r = await tx.query(
      `update leads set status = coalesce($3, status), notes = coalesce($4, notes), updated_at = now() where tenant_id = $1 and id = $2`,
      [ctx.tenantId, id, parsed.data.status ?? null, parsed.data.notes === undefined ? null : cleanText(parsed.data.notes, 4000)],
    );
    if (!r.rowCount) throw new NotFoundError();
    await audit(tx, ctx, 'lead.updated', 'lead', id, parsed.data);
  });
}
