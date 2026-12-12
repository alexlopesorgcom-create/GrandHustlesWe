import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  assertStripeTestKey, buildCheckoutSessionParams, buildSquareAuthorizeUrl, createCheckoutSession, LiveKeyRefusedError,
  mapSquareEvent, mapStripeEvent, platformStatus, PLATFORM_STATUS_LABEL, PROVIDERS, serverStatus, squareBaseUrl, stripeFormEncode,
  verifySquareSignature, verifyStripeSignature, sendEmail,
} from '../src/index';

const SECRET = 'whsec_test_secret';
const sign = (body: string, t: number, secret = SECRET) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

describe('Stripe webhook signatures', () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
  const now = 1_760_000_000_000;
  const t = Math.floor(now / 1000);

  it('accepts a valid signature', () => {
    expect(verifyStripeSignature(body, sign(body, t), SECRET, { now })).toEqual({ valid: true });
  });
  it('accepts when one of several v1 signatures matches (secret rotation)', () => {
    const header = `t=${t},v1=deadbeef,${sign(body, t).split(',')[1]}`;
    expect(verifyStripeSignature(body, header, SECRET, { now }).valid).toBe(true);
  });
  it('rejects a tampered body, a wrong secret, a stale timestamp and garbage', () => {
    expect(verifyStripeSignature(body + ' ', sign(body, t), SECRET, { now }).reason).toBe('no_matching_signature');
    expect(verifyStripeSignature(body, sign(body, t, 'whsec_other'), SECRET, { now }).valid).toBe(false);
    expect(verifyStripeSignature(body, sign(body, t - 301), SECRET, { now }).reason).toBe('timestamp_out_of_tolerance');
    expect(verifyStripeSignature(body, null, SECRET, { now }).reason).toBe('missing_header');
    expect(verifyStripeSignature(body, 'nonsense', SECRET, { now }).reason).toBe('malformed_header');
  });
});

describe('Stripe checkout (test mode only)', () => {
  it('refuses live keys and malformed keys', () => {
    expect(() => assertStripeTestKey('sk_live_abc')).toThrow(LiveKeyRefusedError);
    expect(() => assertStripeTestKey('rk_live_abc')).toThrow(LiveKeyRefusedError);
    expect(() => assertStripeTestKey('pk_test_abc')).toThrow(/formato/);
    expect(() => assertStripeTestKey(undefined)).toThrow(/no está configurado/);
    expect(assertStripeTestKey('sk_test_abc')).toBe('sk_test_abc');
  });

  it('form-encodes nested params the way Stripe expects', () => {
    expect(stripeFormEncode({ a: { b: [{ c: 1 }, { c: 'x y' }] }, d: undefined })).toBe('a%5Bb%5D%5B0%5D%5Bc%5D=1&a%5Bb%5D%5B1%5D%5Bc%5D=x%20y');
  });

  it('builds a session tied to the order with metadata on the payment intent', () => {
    const p = buildCheckoutSessionParams({ orderId: 'o1', tenantId: 't1', currency: 'USD', lines: [{ name: 'Rosa', unitAmountCents: 450, quantity: 3 }], successUrl: 's', cancelUrl: 'c' });
    expect(p.metadata).toEqual({ order_id: 'o1', tenant_id: 't1' });
    expect(p.payment_intent_data.metadata).toEqual(p.metadata);
    expect(p.line_items[0]).toEqual({ quantity: 3, price_data: { currency: 'usd', unit_amount: 450, product_data: { name: 'Rosa' } } });
  });

  it('sends an idempotency key and the connected account header', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }), { status: 200 }));
    const r = await createCheckoutSession({
      secretKey: 'sk_test_x', orderId: 'o1', tenantId: 't1', currency: 'USD', lines: [{ name: 'Rosa', unitAmountCents: 450, quantity: 1 }],
      successUrl: 'https://x/s', cancelUrl: 'https://x/c', connectedAccountId: 'acct_123', fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(r.id).toBe('cs_test_1');
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers['Idempotency-Key']).toBe('checkout-o1');
    expect(headers['Stripe-Account']).toBe('acct_123');
  });

  it('maps events into provider-agnostic payment events', () => {
    const paid = mapStripeEvent({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_status: 'paid', amount_total: 2500, currency: 'usd', metadata: { order_id: 'o1', tenant_id: 't1' } } } });
    expect(paid).toMatchObject({ orderId: 'o1', tenantId: 't1', payment: { kind: 'payment_succeeded', amountCents: 2500, currency: 'usd' } });
    const unpaid = mapStripeEvent({ id: 'evt_2', type: 'checkout.session.completed', data: { object: { payment_status: 'unpaid', metadata: {} } } });
    expect(unpaid.payment).toEqual({ kind: 'checkout_started' });
    expect(mapStripeEvent({ id: 'e', type: 'charge.refunded', data: { object: { amount_refunded: 500, metadata: { order_id: 'o1' } } } }).payment).toEqual({ kind: 'refunded', refundedTotalCents: 500 });
    expect(mapStripeEvent({ id: 'e', type: 'customer.created', data: { object: {} } }).payment).toBeNull();
  });
});

describe('Square (sandbox only)', () => {
  it('refuses production and builds the sandbox OAuth URL', () => {
    expect(() => squareBaseUrl('production')).toThrow(LiveKeyRefusedError);
    const url = new URL(buildSquareAuthorizeUrl({ clientId: 'sandbox-sq0idb-x', state: 'st4te' }));
    expect(url.origin).toBe('https://connect.squareupsandbox.com');
    expect(url.searchParams.get('state')).toBe('st4te');
    expect(url.searchParams.get('scope')).toContain('PAYMENTS_WRITE');
  });

  it('verifies webhook signatures over notification URL + body', () => {
    const body = '{"event_id":"1"}';
    const url = 'https://shinovare.example/api/webhooks/square';
    const sig = createHmac('sha256', 'sigkey').update(url + body).digest('base64');
    expect(verifySquareSignature({ rawBody: body, signature: sig, signatureKey: 'sigkey', notificationUrl: url })).toBe(true);
    expect(verifySquareSignature({ rawBody: body, signature: sig, signatureKey: 'sigkey', notificationUrl: url + '?x' })).toBe(false);
    expect(verifySquareSignature({ rawBody: body, signature: null, signatureKey: 'sigkey', notificationUrl: url })).toBe(false);
  });

  it('maps payment and refund events', () => {
    const e = mapSquareEvent({ event_id: 'e1', type: 'payment.updated', merchant_id: 'M1', data: { object: { payment: { id: 'p1', order_id: 'sqo1', status: 'COMPLETED', amount_money: { amount: 1200, currency: 'USD' } } } } });
    expect(e).toMatchObject({ merchantId: 'M1', squareOrderId: 'sqo1', payment: { kind: 'payment_succeeded', amountCents: 1200 } });
    expect(mapSquareEvent({ event_id: 'e2', type: 'payment.updated', data: { object: { payment: { status: 'FAILED' } } } }).payment).toEqual({ kind: 'payment_failed' });
    expect(mapSquareEvent({ event_id: 'e3', type: 'refund.updated', data: { object: { refund: { status: 'COMPLETED', amount_money: { amount: 300 } } } } }).payment).toEqual({ kind: 'refunded', refundedTotalCents: 300 });
  });
});

describe('registry reports real status', () => {
  const stripe = PROVIDERS.find((p) => p.id === 'stripe')!;
  it('needs every credential and blocks live keys', () => {
    expect(platformStatus(stripe, {})).toBe('not_configured');
    expect(platformStatus(stripe, { STRIPE_SECRET_KEY: 'sk_test_x' })).toBe('not_configured');
    expect(platformStatus(stripe, { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec' })).toBe('configured');
    expect(platformStatus(stripe, { STRIPE_SECRET_KEY: 'sk_live_x', STRIPE_WEBHOOK_SECRET: 'whsec' })).toBe('blocked_live_key');
  });
  it('lists the variables the routes actually read', () => {
    // Square's webhook route signs over SQUARE_WEBHOOK_URL; the leads route mails SHINOVARE_LEADS_EMAIL.
    const square = PROVIDERS.find((p) => p.id === 'square')!;
    const resend = PROVIDERS.find((p) => p.id === 'resend')!;
    const squareEnv = { SQUARE_APPLICATION_ID: 'a', SQUARE_APPLICATION_SECRET: 'b', SQUARE_WEBHOOK_SIGNATURE_KEY: 'c' };
    expect(platformStatus(square, squareEnv)).toBe('not_configured');
    expect(platformStatus(square, { ...squareEnv, SQUARE_WEBHOOK_URL: 'https://example.test/api/webhooks/square' })).toBe('configured');
    expect(platformStatus(resend, { RESEND_API_KEY: 're_x' })).toBe('not_configured');
    expect(platformStatus(resend, { RESEND_API_KEY: 're_x', SHINOVARE_LEADS_EMAIL: 'team@example.test' })).toBe('configured');
  });
  it('takes the database status from the running server, not from DATABASE_URL alone', () => {
    const db = PROVIDERS.find((p) => p.category === 'storage')!;
    expect(serverStatus(db, { DATABASE_URL: 'postgres://u:p@h/d' }, { databaseKind: 'postgres' })).toBe('verified');
    expect(serverStatus(db, { DATABASE_URL: 'postgres://u:p@h/d' }, { databaseKind: 'pglite-memory' })).toBe('not_configured');
    expect(serverStatus(db, {}, { databaseKind: 'pglite-memory' })).toBe('not_configured');
    // Payment providers keep the env-based rules, live-key block included.
    expect(serverStatus(stripe, { STRIPE_SECRET_KEY: 'sk_live_x', STRIPE_WEBHOOK_SECRET: 'w' }, { databaseKind: 'postgres' })).toBe('blocked_live_key');
    expect(PLATFORM_STATUS_LABEL.verified).toBe('Conectada · verificada al iniciar');
  });
  it('email reports not sent when unconfigured', async () => {
    expect(await sendEmail({ apiKey: undefined, from: 'a', to: 'b', subject: 's', text: 't' })).toEqual({ sent: false, error: 'not_configured' });
  });
});
