import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '@shinovare/database';
import {
  ConflictError, ForbiddenError, ValidationError, DEFAULT_SIMULATOR_INPUT, estimateProject, evaluateAiAction,
  createIntelligenceGateway, IntelligenceDisabledError, floraPageSchema, getEditorState, getPublishedContent,
  listPageVersions, publishPage, restoreVersion, saveDraft, simulate, type FloraPageContent, createLead, listLeads,
  updateLead, getTenantBySlug, login, tenantContext, switchTenant, resolveSession,
} from '../src/index';
import { ctxFor, DEMO, PASSWORD, setupDemoDb } from './helpers';

let db: Database;
beforeAll(async () => {
  db = await setupDemoDb();
});
afterAll(() => db.close());

describe('visual editor: drafts, publishing, history, restore', () => {
  it('autosave uses optimistic concurrency so two devices cannot silently overwrite each other', async () => {
    const owner = await ctxFor(db, DEMO.users.floraOwner);
    const state = await getEditorState<FloraPageContent>(db, owner, 'home');
    const deviceA = await saveDraft(db, owner, 'home', { content: { ...state.draft, heroTitle: 'Desde el teléfono' }, baseRev: state.draftRev }, floraPageSchema);
    expect(deviceA.draftRev).toBe(state.draftRev + 1);
    // Device B still holds the old revision.
    const err = await saveDraft(db, owner, 'home', { content: { ...state.draft, heroTitle: 'Desde la laptop' }, baseRev: state.draftRev }, floraPageSchema).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictError);
    expect((err as ConflictError).details).toMatchObject({ latest: { draft: { heroTitle: 'Desde el teléfono' } } });
  });

  it('drafts are invisible to the storefront until published, then versioned', async () => {
    const owner = await ctxFor(db, DEMO.users.floraOwner);
    const tenantId = owner.tenantId;
    const before = await getPublishedContent<FloraPageContent>(db, tenantId, 'home');
    expect(before?.heroTitle).not.toBe('Desde el teléfono');
    const published = await publishPage<FloraPageContent>(db, owner, 'home', 'Nuevo título');
    expect(published.publishedVersion).toBe(2);
    expect((await getPublishedContent<FloraPageContent>(db, tenantId, 'home'))?.heroTitle).toBe('Desde el teléfono');
    const versions = await listPageVersions(db, owner, 'home');
    expect(versions.map((v) => v.version)).toEqual([2, 1]);
    const restored = await restoreVersion<FloraPageContent>(db, owner, 'home', versions[1]!.id);
    expect(restored.draft.heroTitle).toBe(before?.heroTitle);
    expect(restored.hasUnpublishedChanges).toBe(true);
  });

  it('validates content and enforces publish permission', async () => {
    const owner = await ctxFor(db, DEMO.users.floraOwner);
    const staff = await ctxFor(db, DEMO.users.floraStaff);
    const s = await getEditorState<FloraPageContent>(db, owner, 'home');
    await expect(saveDraft(db, owner, 'home', { content: { ...s.draft, accent: 'red; background:url(x)' }, baseRev: s.draftRev }, floraPageSchema)).rejects.toBeInstanceOf(ValidationError);
    await expect(publishPage(db, staff, 'home')).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('leads CRM (platform tenant)', () => {
  it('stores public leads and lets the SHINOVARE team manage them', async () => {
    const platform = (await getTenantBySlug(db, DEMO.platformSlug))!;
    await expect(createLead(db, platform.id, { kind: 'demo', name: 'A', email: 'bad' })).rejects.toBeInstanceOf(ValidationError);
    const { id } = await createLead(db, platform.id, { kind: 'project', name: 'Laura Pruebas', email: 'laura@example.test', consent: true, configuration: { modules: ['storefront'] } });
    const r = await login(db, { email: DEMO.users.platform, password: PASSWORD });
    await switchTenant(db, r.session, platform.id);
    const ctx = tenantContext((await resolveSession(db, r.token))!);
    const leads = await listLeads(db, ctx);
    expect(leads[0]).toMatchObject({ id, name: 'Laura Pruebas', status: 'new' });
    await updateLead(db, ctx, id, { status: 'contacted', notes: 'Llamada agendada' });
    expect((await listLeads(db, ctx))[0]).toMatchObject({ status: 'contacted', notes: 'Llamada agendada' });
  });
});

describe('business: estimator', () => {
  it('recommends plans by scope and labels starter eligibility', () => {
    const starter = estimateProject({ industry: 'florist', modules: ['website'], locations: 1, languages: 1, products: 10, urgency: 'standard' });
    expect(starter.plan).toBe('starter');
    expect(starter.starterEligible).toBe(true);
    expect(starter.setupUsd).toEqual({ low: 0, high: 0 });
    const store = estimateProject({ industry: 'florist', modules: ['website', 'storefront', 'payments'], locations: 1, languages: 2, products: 80, urgency: 'standard' });
    expect(store.plan).toBe('business');
    expect(store.setupUsd.low).toBeGreaterThan(0);
    expect(store.hours.high).toBeGreaterThan(store.hours.low);
    const app = estimateProject({ industry: 'food', modules: ['mobileApp', 'storefront'], locations: 3, languages: 1, products: 300, urgency: 'priority' });
    expect(app.plan).toBe('intelligence');
    expect(app.notes.length).toBeGreaterThan(0);
  });
});

describe('business: profitability simulator', () => {
  it('with no churn and no new clients the base stays flat', () => {
    const input = structuredClone(DEFAULT_SIMULATOR_INPUT);
    input.monthlyChurnPct = 0;
    for (const p of Object.values(input.plans)) {
      p.newClientsPerMonth = 0;
      p.startingClients = 10;
    }
    const r = simulate(input);
    expect(r.months[0]!.clients).toBeCloseTo(40);
    expect(r.months.at(-1)!.clients).toBeCloseTo(40);
    expect(r.months.at(-1)!.mrr).toBeCloseTo(10 * (25 + 79 + 199 + 450));
  });

  it('churn shrinks the base geometrically and payment fees are applied', () => {
    const input = structuredClone(DEFAULT_SIMULATOR_INPUT);
    input.monthlyChurnPct = 10;
    for (const p of Object.values(input.plans)) p.newClientsPerMonth = 0;
    input.plans.business.startingClients = 100;
    input.fixedMonthly = 0;
    const r = simulate(input);
    expect(r.months[0]!.clients).toBeCloseTo(90);
    expect(r.months[1]!.clients).toBeCloseTo(81);
    const b = input.plans.business;
    const perClient = b.hostingPerClient + b.storagePerClient + b.apiPerClient + b.supportHoursPerClient * input.supportHourlyCost + b.priceMonthly * 0.029 + 0.3;
    expect(r.months[0]!.cogs).toBeCloseTo(90 * perClient);
  });

  it('flags plans that lose money per client', () => {
    const input = structuredClone(DEFAULT_SIMULATOR_INPUT);
    input.plans.starter.supportHoursPerClient = 3;
    const r = simulate(input);
    const starter = r.unit.find((u) => u.plan === 'starter')!;
    expect(starter.contributionPerClient).toBeLessThan(0);
    expect(starter.warnings.join(' ')).toMatch(/pérdidas/);
  });

  it('default assumptions produce a finite projection with a break-even report', () => {
    const r = simulate(DEFAULT_SIMULATOR_INPUT);
    expect(r.months).toHaveLength(24);
    expect(Number.isFinite(r.final.mrr)).toBe(true);
    expect(r.unit.every((u) => Number.isFinite(u.contributionPerClient))).toBe(true);
  });
});

describe('intelligence guardrails', () => {
  it('drafts run automatically; money and bulk actions need confirmation; missing permission is denied', () => {
    expect(evaluateAiAction({ category: 'draft_text', description: 'Describe la rosa' }, 'staff').decision).toBe('auto');
    expect(evaluateAiAction({ category: 'price_change', description: '+5 %', affectedCount: 40 }, 'manager').decision).toBe('confirm');
    expect(evaluateAiAction({ category: 'price_change', description: '+5 %' }, 'staff').decision).toBe('deny');
    expect(evaluateAiAction({ category: 'refund', description: 'Reembolso', amountCents: 5000 }, 'admin').decision).toBe('deny');
    expect(evaluateAiAction({ category: 'refund', description: 'Reembolso', amountCents: 5000 }, 'owner').decision).toBe('confirm');
  });

  it('the gateway is disabled without a provider and enforces budgets when enabled', async () => {
    const off = createIntelligenceGateway({ provider: null, monthlyBudgetCents: 1000 });
    expect(off.enabled).toBe(false);
    await expect(off.complete('t1', 'hola')).rejects.toBeInstanceOf(IntelligenceDisabledError);
    const on = createIntelligenceGateway({ provider: { name: 'fake', complete: async () => ({ text: 'ok', costCents: 600 }) }, monthlyBudgetCents: 1000 });
    await on.complete('t1', 'a');
    await on.complete('t1', 'b');
    await expect(on.complete('t1', 'c')).rejects.toThrow(/Límite/);
    expect(on.remainingBudgetCents('t2')).toBe(1000);
  });
});
