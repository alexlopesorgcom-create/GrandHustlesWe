import { ForbiddenError } from './errors';

export const ROLES = ['owner', 'admin', 'manager', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'catalog.read',
  'catalog.write',
  'prices.write',
  'inventory.write',
  'orders.read',
  'orders.write',
  'pages.write',
  'pages.publish',
  'media.write',
  'reports.read',
  'data.export',
  'audit.read',
  'team.read',
  'team.manage',
  'branches.manage',
  'settings.write',
  'integrations.read',
  'integrations.manage',
  // Platform-only (SHINOVARE's own tenant)
  'leads.read',
  'leads.manage',
  'finance.simulate',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const PLATFORM_ONLY: Permission[] = ['leads.read', 'leads.manage', 'finance.simulate'];
const MERCHANT_ALL = PERMISSIONS.filter((p) => !PLATFORM_ONLY.includes(p));

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: MERCHANT_ALL,
  // Admins run the business but cannot connect payment accounts or change team ownership.
  admin: MERCHANT_ALL.filter((p) => p !== 'integrations.manage' && p !== 'team.manage'),
  manager: [
    'catalog.read', 'catalog.write', 'prices.write', 'inventory.write',
    'orders.read', 'orders.write', 'pages.write', 'pages.publish', 'media.write',
    'reports.read', 'data.export', 'audit.read', 'team.read', 'integrations.read',
  ],
  // Floor staff: keep stock and orders moving; cannot change prices, pages or settings.
  staff: ['catalog.read', 'inventory.write', 'orders.read', 'orders.write', 'media.write'],
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  manager: 'Gerente',
  staff: 'Personal',
};

export function permissionsFor(role: Role, tenantKind: 'platform' | 'merchant'): Set<Permission> {
  const perms = new Set<Permission>(ROLE_PERMISSIONS[role]);
  if (tenantKind === 'platform' && (role === 'owner' || role === 'admin')) {
    for (const p of PLATFORM_ONLY) perms.add(p);
  }
  return perms;
}

export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  tenantKind: 'platform' | 'merchant';
  /** null for anonymous storefront actions. */
  userId: string | null;
  role: Role | 'public';
  permissions: ReadonlySet<Permission>;
  ip?: string;
}

export function can(ctx: Pick<TenantContext, 'permissions'>, permission: Permission): boolean {
  return ctx.permissions.has(permission);
}

export function requirePermission(ctx: Pick<TenantContext, 'permissions'>, permission: Permission): void {
  if (!ctx.permissions.has(permission)) throw new ForbiddenError();
}

/** Context for unauthenticated storefront operations on a known tenant. */
export function publicContext(tenant: { id: string; slug: string; kind: 'platform' | 'merchant' }, ip?: string): TenantContext {
  return { tenantId: tenant.id, tenantSlug: tenant.slug, tenantKind: tenant.kind, userId: null, role: 'public', permissions: new Set(), ip };
}
