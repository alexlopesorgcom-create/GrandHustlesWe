import { applyPaymentEvent, beginWebhookEvent, finishWebhookEvent, ForbiddenError, ValidationError } from '@shinovare/core';
import { mapStripeEvent, verifyStripeSignature } from '@shinovare/integrations';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import { sha256Hex } from '@shinovare/security';
import { json, route } from '@/lib/server/http';

/**
 * Stripe webhook: signature verified over the raw body (300 s tolerance), each event recorded
 * once (duplicates acknowledged without reprocessing), and payment state changes applied
 * through the monotonic state machine with amount/currency checks.
 */
export const POST = route(
  async (req, { rt }) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) throw new ForbiddenError('Webhook de Stripe no configurado.');
    const raw = await req.text();
    if (raw.length > 256 * 1024) throw new ValidationError('Evento demasiado grande.');
    const sig = verifyStripeSignature(raw, req.headers.get('stripe-signature'), secret);
    if (!sig.valid) return json({ error: { code: 'bad_signature', message: sig.reason } }, { status: 400 });
    const event = JSON.parse(raw) as Parameters<typeof mapStripeEvent>[0];
    const mapped = mapStripeEvent(event);
    if (!mapped.tenantId || !UUID_RE.test(mapped.tenantId) || !mapped.orderId || !mapped.payment) return json({ received: true, ignored: true });
    const record = await beginWebhookEvent(rt.db, { provider: 'stripe', eventId: mapped.eventId, type: mapped.type, payloadSha256: sha256Hex(raw), tenantId: mapped.tenantId });
    if (record.duplicate) return json({ received: true, duplicate: true });
    try {
      const r = await applyPaymentEvent(rt.db, mapped.tenantId, mapped.orderId, mapped.payment, { provider: 'stripe', reference: mapped.reference ?? undefined });
      await finishWebhookEvent(rt.db, record.id, 'processed');
      return json({ received: true, status: r.status, changed: r.changed });
    } catch (e) {
      await finishWebhookEvent(rt.db, record.id, 'failed', (e as Error).message);
      throw e;
    }
  },
  { webhook: true },
);
