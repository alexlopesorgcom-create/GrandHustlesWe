import { hmacSha256, safeEqual } from '@shinovare/security';
import { LiveKeyRefusedError, type MappedPaymentEvent } from './stripe';

/**
 * Square adapter — per-merchant OAuth so each business keeps its own Square account and its
 * revenue never passes through SHINOVARE. SANDBOX ONLY until explicitly authorised.
 */
export type SquareEnvironment = 'sandbox' | 'production';
export const SQUARE_API_VERSION = process.env.SQUARE_API_VERSION ?? '2025-10-16';

export function squareBaseUrl(env: SquareEnvironment): string {
  if (env !== 'sandbox') throw new LiveKeyRefusedError('Square');
  return 'https://connect.squareupsandbox.com';
}

export const SQUARE_SCOPES = [
  'MERCHANT_PROFILE_READ',
  'ITEMS_READ',
  'ITEMS_WRITE',
  'INVENTORY_READ',
  'INVENTORY_WRITE',
  'ORDERS_READ',
  'ORDERS_WRITE',
  'PAYMENTS_READ',
  'PAYMENTS_WRITE',
  'APPOINTMENTS_READ',
] as const;

export function buildSquareAuthorizeUrl(opts: { clientId: string; state: string; env?: SquareEnvironment; scopes?: readonly string[] }): string {
  const url = new URL('/oauth2/authorize', squareBaseUrl(opts.env ?? 'sandbox'));
  url.searchParams.set('client_id', opts.clientId);
  url.searchParams.set('scope', (opts.scopes ?? SQUARE_SCOPES).join(' '));
  url.searchParams.set('session', 'false');
  url.searchParams.set('state', opts.state);
  return url.toString();
}

export async function exchangeSquareCode(opts: {
  clientId: string;
  clientSecret: string;
  code: string;
  env?: SquareEnvironment;
  fetchImpl?: typeof fetch;
}): Promise<{ accessToken: string; refreshToken: string; expiresAt: string; merchantId: string }> {
  const res = await (opts.fetchImpl ?? fetch)(`${squareBaseUrl(opts.env ?? 'sandbox')}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Square-Version': SQUARE_API_VERSION },
    body: JSON.stringify({ client_id: opts.clientId, client_secret: opts.clientSecret, code: opts.code, grant_type: 'authorization_code' }),
  });
  const b = (await res.json()) as Record<string, any>;
  if (!res.ok || !b.access_token) throw new Error(`Square OAuth: ${b.errors?.[0]?.detail ?? `HTTP ${res.status}`}`);
  return { accessToken: b.access_token, refreshToken: b.refresh_token, expiresAt: b.expires_at, merchantId: b.merchant_id };
}

/** Hosted checkout via Payment Links (Square stores the card data, not SHINOVARE). */
export async function createSquarePaymentLink(opts: {
  accessToken: string;
  locationId: string;
  orderId: string;
  currency: string;
  lines: Array<{ name: string; unitAmountCents: number; quantity: number }>;
  redirectUrl: string;
  env?: SquareEnvironment;
  fetchImpl?: typeof fetch;
}): Promise<{ url: string; squareOrderId: string }> {
  const res = await (opts.fetchImpl ?? fetch)(`${squareBaseUrl(opts.env ?? 'sandbox')}/v2/online-checkout/payment-links`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.accessToken}`, 'Content-Type': 'application/json', 'Square-Version': SQUARE_API_VERSION },
    body: JSON.stringify({
      idempotency_key: `link-${opts.orderId}`,
      order: {
        location_id: opts.locationId,
        reference_id: opts.orderId,
        line_items: opts.lines.map((l) => ({
          name: l.name.slice(0, 500),
          quantity: String(l.quantity),
          base_price_money: { amount: l.unitAmountCents, currency: opts.currency.toUpperCase() },
        })),
      },
      checkout_options: { redirect_url: opts.redirectUrl },
    }),
  });
  const b = (await res.json()) as Record<string, any>;
  if (!res.ok || !b.payment_link?.url) throw new Error(`Square: ${b.errors?.[0]?.detail ?? `HTTP ${res.status}`}`);
  return { url: b.payment_link.url, squareOrderId: b.payment_link.order_id };
}

/** x-square-hmacsha256-signature = base64(HMAC-SHA256(signatureKey, notificationUrl + rawBody)). */
export function verifySquareSignature(opts: { rawBody: string; signature: string | null; signatureKey: string; notificationUrl: string }): boolean {
  if (!opts.signature) return false;
  const expected = hmacSha256(opts.signatureKey, opts.notificationUrl + opts.rawBody, 'base64');
  return safeEqual(opts.signature, expected);
}

export interface SquareMapped {
  eventId: string;
  type: string;
  merchantId: string | null;
  squareOrderId: string | null;
  reference: string | null;
  payment: MappedPaymentEvent | null;
}

export function mapSquareEvent(event: { event_id: string; type: string; merchant_id?: string; data?: { object?: Record<string, any> } }): SquareMapped {
  const obj = event.data?.object ?? {};
  const base = { eventId: event.event_id, type: event.type, merchantId: event.merchant_id ?? null };
  if (event.type === 'payment.created' || event.type === 'payment.updated') {
    const p = obj.payment ?? {};
    const status = String(p.status ?? '');
    const payment: MappedPaymentEvent | null =
      status === 'COMPLETED'
        ? { kind: 'payment_succeeded', amountCents: Number(p.amount_money?.amount ?? 0), currency: String(p.amount_money?.currency ?? '') }
        : status === 'FAILED' || status === 'CANCELED'
          ? { kind: 'payment_failed' }
          : status === 'APPROVED' || status === 'PENDING'
            ? { kind: 'checkout_started' }
            : null;
    return { ...base, squareOrderId: p.order_id ?? null, reference: p.id ?? null, payment };
  }
  if (event.type === 'refund.updated' || event.type === 'refund.created') {
    const r = obj.refund ?? {};
    return {
      ...base,
      squareOrderId: r.order_id ?? null,
      reference: r.payment_id ?? null,
      payment: r.status === 'COMPLETED' ? { kind: 'refunded', refundedTotalCents: Number(r.amount_money?.amount ?? 0) } : null,
    };
  }
  return { ...base, squareOrderId: null, reference: null, payment: null };
}
