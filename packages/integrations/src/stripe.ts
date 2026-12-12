import { hmacSha256, safeEqual } from '@shinovare/security';

/**
 * Stripe adapter (REST over fetch, no SDK). TEST MODE ONLY until the business explicitly
 * authorises live payments: live keys are refused here, not just in configuration.
 * Card data never touches SHINOVARE servers — customers pay on Stripe-hosted Checkout.
 */
export class LiveKeyRefusedError extends Error {
  constructor(provider: string) {
    super(`${provider}: se detectó una clave de producción. SHINOVARE opera solo en modo de prueba hasta autorización explícita.`);
  }
}

export function assertStripeTestKey(secretKey: string | undefined): string {
  if (!secretKey) throw new Error('Stripe no está configurado (STRIPE_SECRET_KEY).');
  if (/^(sk|rk)_live_/.test(secretKey)) throw new LiveKeyRefusedError('Stripe');
  if (!/^(sk|rk)_test_/.test(secretKey)) throw new Error('STRIPE_SECRET_KEY no tiene un formato válido de prueba.');
  return secretKey;
}

/** Flatten nested params into Stripe's form encoding: a[b][0][c]=v. */
export function stripeFormEncode(params: Record<string, unknown>, prefix = ''): string {
  const out: string[] = [];
  const walk = (value: unknown, key: string) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${key}[${i}]`));
    else if (typeof value === 'object') for (const [k, v] of Object.entries(value as Record<string, unknown>)) walk(v, key ? `${key}[${k}]` : k);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  };
  walk(params, prefix);
  return out.join('&');
}

export interface CheckoutLine {
  name: string;
  unitAmountCents: number;
  quantity: number;
}

export interface CreateCheckoutInput {
  secretKey: string;
  orderId: string;
  tenantId: string;
  currency: string;
  lines: CheckoutLine[];
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string | null;
  /** Stripe Connect: charge on the merchant's own connected account. */
  connectedAccountId?: string | null;
  fetchImpl?: typeof fetch;
}

export function buildCheckoutSessionParams(input: Omit<CreateCheckoutInput, 'secretKey' | 'fetchImpl' | 'connectedAccountId'>) {
  const metadata = { order_id: input.orderId, tenant_id: input.tenantId };
  return {
    mode: 'payment',
    client_reference_id: input.orderId,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    customer_email: input.customerEmail || undefined,
    metadata,
    payment_intent_data: { metadata },
    line_items: input.lines.map((l) => ({
      quantity: l.quantity,
      price_data: { currency: input.currency.toLowerCase(), unit_amount: l.unitAmountCents, product_data: { name: l.name.slice(0, 250) } },
    })),
  };
}

export async function createCheckoutSession(input: CreateCheckoutInput): Promise<{ id: string; url: string }> {
  const key = assertStripeTestKey(input.secretKey);
  const res = await (input.fetchImpl ?? fetch)('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // Same order → same session: protects against double submissions.
      'Idempotency-Key': `checkout-${input.orderId}`,
      ...(input.connectedAccountId ? { 'Stripe-Account': input.connectedAccountId } : {}),
    },
    body: stripeFormEncode(buildCheckoutSessionParams(input)),
  });
  const body = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!res.ok || !body.id || !body.url) throw new Error(`Stripe: ${body.error?.message ?? `HTTP ${res.status}`}`);
  return { id: body.id, url: body.url };
}

export interface StripeSignatureResult {
  valid: boolean;
  reason?: 'missing_header' | 'malformed_header' | 'timestamp_out_of_tolerance' | 'no_matching_signature';
}

/** Verify a Stripe-Signature header (scheme v1 = HMAC-SHA256 over "<t>.<raw body>"). */
export function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  opts: { toleranceSeconds?: number; now?: number } = {},
): StripeSignatureResult {
  if (!header) return { valid: false, reason: 'missing_header' };
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const v1 = parts.filter(([k]) => k === 'v1').map(([, v]) => v ?? '');
  if (!t || !/^\d+$/.test(t) || !v1.length) return { valid: false, reason: 'malformed_header' };
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  if (Math.abs(now - Number(t)) > (opts.toleranceSeconds ?? 300)) return { valid: false, reason: 'timestamp_out_of_tolerance' };
  const expected = hmacSha256(secret, `${t}.${rawBody}`, 'hex');
  return v1.some((sig) => safeEqual(sig, expected)) ? { valid: true } : { valid: false, reason: 'no_matching_signature' };
}

export type MappedPaymentEvent =
  | { kind: 'checkout_started' }
  | { kind: 'payment_succeeded'; amountCents: number; currency: string }
  | { kind: 'payment_failed' }
  | { kind: 'refunded'; refundedTotalCents: number };

export interface StripeMapped {
  eventId: string;
  type: string;
  orderId: string | null;
  tenantId: string | null;
  reference: string | null;
  payment: MappedPaymentEvent | null;
}

/** Translate a verified Stripe event into SHINOVARE's provider-agnostic payment event. */
export function mapStripeEvent(event: { id: string; type: string; data: { object: Record<string, any> } }): StripeMapped {
  const o = event.data.object ?? {};
  const meta = (o.metadata ?? {}) as Record<string, string>;
  const base = { eventId: event.id, type: event.type, orderId: meta.order_id ?? o.client_reference_id ?? null, tenantId: meta.tenant_id ?? null, reference: o.id ?? null };
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      return o.payment_status === 'paid'
        ? { ...base, payment: { kind: 'payment_succeeded', amountCents: Number(o.amount_total), currency: String(o.currency ?? '') } }
        : { ...base, payment: { kind: 'checkout_started' } };
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired':
      return { ...base, payment: { kind: 'payment_failed' } };
    case 'charge.refunded':
      return { ...base, payment: { kind: 'refunded', refundedTotalCents: Number(o.amount_refunded ?? 0) } };
    default:
      return { ...base, payment: null };
  }
}
