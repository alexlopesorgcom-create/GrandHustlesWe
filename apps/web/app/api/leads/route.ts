import { createLead } from '@shinovare/core';
import { sendEmail } from '@shinovare/integrations';
import { json, limit, readJson, route } from '@/lib/server/http';

/** Public lead intake (07 CONNECTION). Stored in the platform tenant; email only if configured. */
export const POST = route(async (req, { rt, ip }) => {
  await limit(rt.limiters.leads, `lead:${ip}`);
  const body = await readJson<Record<string, unknown>>(req, 24 * 1024);
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    // Honeypot filled: almost certainly a bot. Nothing is stored and we say so.
    return json({ reference: null, stored: false, persistent: rt.db.persistent, notification: 'not_configured' }, { status: 202 });
  }
  const { website: _hp, ...input } = body;
  const { id } = await createLead(rt.db, rt.tenants.platform, input, { source: 'website', ip });
  const reference = id.slice(0, 8).toUpperCase();
  let notification: 'sent' | 'not_configured' | 'failed' = 'not_configured';
  const to = process.env.SHINOVARE_LEADS_EMAIL;
  if (to) {
    const r = await sendEmail({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.SHINOVARE_EMAIL_FROM ?? 'SHINOVARE <onboarding@resend.dev>',
      to,
      subject: `Nueva solicitud ${reference} (${String(input.kind ?? '')})`,
      text: `Referencia ${reference}. Revísala en SHINOVARE Control → Prospectos.`,
    });
    notification = r.sent ? 'sent' : r.error === 'not_configured' ? 'not_configured' : 'failed';
  }
  return json({ reference, stored: true, persistent: rt.db.persistent, notification }, { status: 201 });
});
