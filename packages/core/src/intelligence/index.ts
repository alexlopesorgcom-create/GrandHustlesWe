import type { Permission, Role } from '../permissions';
import { permissionsFor } from '../permissions';

/**
 * SHINOVARE INTELLIGENCE — guardrail layer. No model provider is wired yet, so the gateway
 * reports itself as disabled and refuses to run (PENDIENTE DE CREDENCIALES). What exists and
 * is tested: the policy that decides whether an AI-proposed action may run automatically,
 * needs a human confirmation, or is denied; and per-tenant usage budgets.
 */
export type AiActionCategory =
  | 'read'
  | 'draft_text'
  | 'catalog_change'
  | 'price_change'
  | 'inventory_change'
  | 'refund'
  | 'customer_message'
  | 'data_export'
  | 'settings_change';

export interface AiProposedAction {
  category: AiActionCategory;
  description: string;
  /** Number of records affected (bulk operations need confirmation). */
  affectedCount?: number;
  /** Money moved or price delta, in cents (absolute). */
  amountCents?: number;
}

export interface AiDecision {
  decision: 'auto' | 'confirm' | 'deny';
  requiredPermission: Permission | null;
  reasons: string[];
}

const REQUIRED: Record<AiActionCategory, Permission | null> = {
  read: 'reports.read',
  draft_text: null,
  catalog_change: 'catalog.write',
  price_change: 'prices.write',
  inventory_change: 'inventory.write',
  refund: 'integrations.manage',
  customer_message: 'orders.write',
  data_export: 'data.export',
  settings_change: 'settings.write',
};

export const AI_ACTION_LABELS: Record<AiActionCategory, string> = {
  read: 'Consultar reportes',
  draft_text: 'Redactar un borrador de texto',
  catalog_change: 'Modificar productos',
  price_change: 'Cambiar precios',
  inventory_change: 'Ajustar inventario',
  refund: 'Emitir un reembolso',
  customer_message: 'Enviar un mensaje a un cliente',
  data_export: 'Exportar datos',
  settings_change: 'Cambiar la configuración',
};

export function evaluateAiAction(action: AiProposedAction, role: Role, tenantKind: 'platform' | 'merchant' = 'merchant'): AiDecision {
  const perm = REQUIRED[action.category];
  const perms = permissionsFor(role, tenantKind);
  const reasons: string[] = [];
  if (perm && !perms.has(perm)) {
    return { decision: 'deny', requiredPermission: perm, reasons: [`Tu rol no tiene el permiso «${perm}».`] };
  }
  if (action.category === 'read') return { decision: 'auto', requiredPermission: perm, reasons: ['Solo lectura dentro de tu negocio.'] };
  if (action.category === 'draft_text') return { decision: 'auto', requiredPermission: null, reasons: ['Se guarda como borrador; nada se publica sin revisión.'] };
  if (['price_change', 'refund', 'data_export', 'customer_message', 'settings_change'].includes(action.category))
    reasons.push('Implica dinero, datos sensibles o comunicación externa.');
  if ((action.affectedCount ?? 1) > 10) reasons.push(`Afecta a ${action.affectedCount} registros.`);
  if ((action.amountCents ?? 0) >= 10_000) reasons.push('Monto igual o superior a 100.00.');
  if (action.category === 'refund' && role !== 'owner') return { decision: 'deny', requiredPermission: perm, reasons: ['Solo el propietario puede autorizar reembolsos.'] };
  return reasons.length
    ? { decision: 'confirm', requiredPermission: perm, reasons }
    : { decision: 'confirm', requiredPermission: perm, reasons: ['Toda modificación propuesta por IA requiere confirmación humana.'] };
}

export class IntelligenceDisabledError extends Error {
  constructor() {
    super('SHINOVARE Intelligence no está habilitado: no hay un proveedor de modelos configurado.');
  }
}

export interface UsageLedger {
  spentCents(tenantId: string, period: string): number;
  record(tenantId: string, period: string, cents: number): void;
}

export class MemoryUsageLedger implements UsageLedger {
  private readonly m = new Map<string, number>();
  spentCents(t: string, p: string) {
    return this.m.get(`${t}:${p}`) ?? 0;
  }
  record(t: string, p: string, c: number) {
    this.m.set(`${t}:${p}`, this.spentCents(t, p) + c);
  }
}

export interface IntelligenceGatewayOptions {
  provider: null | { name: string; complete: (prompt: string) => Promise<{ text: string; costCents: number }> };
  monthlyBudgetCents: number;
  ledger?: UsageLedger;
}

export function createIntelligenceGateway(opts: IntelligenceGatewayOptions) {
  const ledger = opts.ledger ?? new MemoryUsageLedger();
  const period = () => new Date().toISOString().slice(0, 7);
  return {
    enabled: opts.provider !== null,
    providerName: opts.provider?.name ?? null,
    remainingBudgetCents(tenantId: string) {
      return Math.max(0, opts.monthlyBudgetCents - ledger.spentCents(tenantId, period()));
    },
    async complete(tenantId: string, prompt: string) {
      if (!opts.provider) throw new IntelligenceDisabledError();
      if (this.remainingBudgetCents(tenantId) <= 0) throw new Error('Límite mensual de consumo de IA alcanzado para este negocio.');
      const r = await opts.provider.complete(prompt);
      ledger.record(tenantId, period(), r.costCents);
      return r.text;
    },
  };
}
