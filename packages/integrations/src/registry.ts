/**
 * Integration registry: what exists, what it needs, and its REAL status.
 * A provider is only ever reported "connected" when a merchant completed authorisation and
 * the connection was verified — environment variables alone never count as connected.
 */
export type PlatformStatus = 'not_configured' | 'configured' | 'blocked_live_key';
export type MerchantStatus = 'not_connected' | 'pending' | 'connected' | 'error';

export interface ProviderDefinition {
  id: string;
  name: string;
  category: 'payments' | 'pos' | 'email' | 'maps' | 'commerce' | 'messaging' | 'analytics' | 'storage' | 'ai';
  phase: 'implemented' | 'evaluating' | 'planned';
  description: string;
  env: string[];
  capabilities: string[];
  docs: string;
}

export const PROVIDERS: ProviderDefinition[] = [
  {
    id: 'stripe', name: 'Stripe', category: 'payments', phase: 'implemented',
    description: 'Checkout alojado por Stripe, webhooks firmados, reembolsos y conciliación. Connect para cuentas propias de cada comerciante.',
    env: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    capabilities: ['Checkout', 'Webhooks firmados', 'Idempotencia', 'Conciliación', 'Connect (planificado)', 'Suscripciones (planificado)'],
    docs: 'https://docs.stripe.com/payments/checkout',
  },
  {
    id: 'square', name: 'Square', category: 'pos', phase: 'implemented',
    description: 'OAuth por comerciante, enlaces de pago alojados, webhooks firmados. Catálogo, inventario y reservas en fases siguientes.',
    env: ['SQUARE_APPLICATION_ID', 'SQUARE_APPLICATION_SECRET', 'SQUARE_WEBHOOK_SIGNATURE_KEY', 'SQUARE_WEBHOOK_URL'],
    capabilities: ['OAuth por comerciante', 'Payment Links', 'Webhooks firmados', 'Catalog/Inventory (planificado)', 'Bookings (planificado)'],
    docs: 'https://developer.squareup.com/docs/oauth-api/overview',
  },
  {
    id: 'resend', name: 'Resend', category: 'email', phase: 'implemented',
    description: 'Notificaciones por correo de nuevas solicitudes y pedidos.',
    // The same variables apps/web/app/api/leads/route.ts reads (SHINOVARE_EMAIL_FROM is optional).
    env: ['RESEND_API_KEY', 'SHINOVARE_LEADS_EMAIL'],
    capabilities: ['Aviso de nuevas solicitudes'],
    docs: 'https://resend.com/docs',
  },
  { id: 'supabase', name: 'Supabase / Postgres', category: 'storage', phase: 'implemented', description: 'Base de datos PostgreSQL compartida y persistente (cualquier Postgres ≥ 15).', env: ['DATABASE_URL'], capabilities: ['Persistencia', 'RLS'], docs: 'https://supabase.com/docs/guides/database/connecting-to-postgres' },
  { id: 'google_business', name: 'Google Business Profile', category: 'maps', phase: 'evaluating', description: 'Horarios y reseñas en el perfil del negocio (requiere aprobación de API).', env: [], capabilities: [], docs: 'https://developers.google.com/my-business' },
  { id: 'google_maps', name: 'Google Maps', category: 'maps', phase: 'planned', description: 'Zonas de entrega por distancia.', env: [], capabilities: [], docs: 'https://developers.google.com/maps' },
  { id: 'shopify', name: 'Shopify', category: 'commerce', phase: 'evaluating', description: 'Sincronización para comerciantes que ya operan en Shopify.', env: [], capabilities: [], docs: 'https://shopify.dev/docs/api' },
  { id: 'whatsapp', name: 'WhatsApp Business', category: 'messaging', phase: 'evaluating', description: 'Avisos de pedido mediante la Cloud API oficial.', env: [], capabilities: [], docs: 'https://developers.facebook.com/docs/whatsapp/cloud-api' },
  { id: 'analytics', name: 'Google Analytics', category: 'analytics', phase: 'planned', description: 'Medición con consentimiento.', env: [], capabilities: [], docs: 'https://developers.google.com/analytics' },
  { id: 'ai', name: 'Proveedor de IA', category: 'ai', phase: 'planned', description: 'SHINOVARE Intelligence (guardrails implementados; proveedor sin configurar).', env: [], capabilities: [], docs: '' },
];

export function platformStatus(provider: ProviderDefinition, env: Record<string, string | undefined>): PlatformStatus {
  if (!provider.env.length || provider.env.some((k) => !env[k])) return 'not_configured';
  if (provider.id === 'stripe' && /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY ?? '')) return 'blocked_live_key';
  return 'configured';
}

export const PLATFORM_STATUS_LABEL: Record<PlatformStatus, string> = {
  not_configured: 'Pendiente de credenciales',
  configured: 'Credenciales de prueba configuradas (sin verificar)',
  blocked_live_key: 'Bloqueado: clave de producción detectada',
};

export const MERCHANT_STATUS_LABEL: Record<MerchantStatus, string> = {
  not_connected: 'No conectado',
  pending: 'Autorización en curso',
  connected: 'Conectado y verificado',
  error: 'Error de conexión',
};
