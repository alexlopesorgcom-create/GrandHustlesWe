import { ForbiddenError, ValidationError, beginWebhookEvent, finishWebhookEvent } from '@shinovare/core';
import { mapSquareEvent, verifySquareSignature } from '@shinovare/integrations';
import { sha256Hex } from '@shinovare/security';
import { json, route } from '@/lib/server/http';

/**
 * Square webhook (sandbox): HMAC-SHA256 over notification URL + raw body. Events are recorded
 * once; mapping a Square merchant to a SHINOVARE tenant requires the merchant's OAuth
 * connection (PENDIENTE DE CREDENCIALES), so verified events are stored and acknowledged.
 */
export const POST = route(
  async (req, { rt }) => {
    const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
    const url = process.env.SQUARE_WEBHOOK_URL;
    if (!key || !url) throw new ForbiddenError('Webhook de Square no configurado.');
    const raw = await req.text();
    if (raw.length > 256 * 1024) throw new ValidationError('Evento demasiado grande.');
    if (!verifySquareSignature({ rawBody: raw, signature: req.headers.get('x-square-hmacsha256-signature'), signatureKey: key, notificationUrl: url }))
      return json({ error: { code: 'bad_signature', message: 'Firma no válida' } }, { status: 400 });
    const mapped = mapSquareEvent(JSON.parse(raw));
    const record = await beginWebhookEvent(rt.db, { provider: 'square', eventId: mapped.eventId, type: mapped.type, payloadSha256: sha256Hex(raw), tenantId: null });
    if (record.duplicate) return json({ received: true, duplicate: true });
    await finishWebhookEvent(rt.db, record.id, 'ignored', 'Comercio de Square sin vincular a un negocio');
    return json({ received: true, stored: true });
  },
  { webhook: true },
);
