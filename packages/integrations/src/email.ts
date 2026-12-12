/**
 * Transactional email via Resend's REST API. Disabled (returns { sent: false }) when not
 * configured, so callers can tell the user the truth instead of pretending a notice was sent.
 */
export async function sendEmail(opts: {
  apiKey: string | undefined;
  from: string;
  to: string;
  subject: string;
  text: string;
  fetchImpl?: typeof fetch;
}): Promise<{ sent: boolean; id?: string; error?: string }> {
  if (!opts.apiKey) return { sent: false, error: 'not_configured' };
  try {
    const res = await (opts.fetchImpl ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: opts.from, to: [opts.to], subject: opts.subject.slice(0, 200), text: opts.text.slice(0, 10_000) }),
    });
    const b = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    return res.ok ? { sent: true, id: b.id } : { sent: false, error: b.message ?? `HTTP ${res.status}` };
  } catch (e) {
    return { sent: false, error: (e as Error).message };
  }
}
