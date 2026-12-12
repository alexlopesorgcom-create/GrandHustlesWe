import type { Metadata } from 'next';
import { Fragment } from 'react';
import { listMerchantIntegrations } from '@shinovare/core';
import { MERCHANT_STATUS_LABEL, PLATFORM_STATUS_LABEL, PROVIDERS, serverStatus } from '@shinovare/integrations';
import { Notice, Tone } from '@shinovare/design-system/react';
import { PLATFORM_TONE } from '@/components/control/status';
import { Card, PageHead } from '@/components/control/ui';
import { requireControl } from '@/lib/server/control';

export const metadata: Metadata = { title: 'Integraciones' };
export const dynamic = 'force-dynamic';

const PHASE = { implemented: 'Implementado', evaluating: 'En evaluación', planned: 'Planificado' } as const;

/** Names move to the next line whole; one longer than the line breaks after an underscore, never mid-word. */
const envName = (name: string) =>
  name.split('_').map((part, i, all) => (
    <Fragment key={i}>
      {part}
      {i < all.length - 1 ? (
        <>
          _<wbr />
        </>
      ) : null}
    </Fragment>
  ));

/**
 * Real status only. "Pendiente de credenciales" means exactly that: the adapter is written and
 * tested, but no test keys are configured on this server, so nothing is connected. Environment
 * variables alone never count as "connected" — only a verified merchant authorisation does.
 */
export default async function IntegrationsPage() {
  const { rt, ctx } = await requireControl('/control/integraciones', 'integrations.read');
  const rows = ctx.tenantKind === 'merchant' ? await listMerchantIntegrations(rt.db, ctx) : [];
  const byProvider = new Map(rows.map((r) => [r.provider, r]));
  const implemented = PROVIDERS.filter((p) => p.phase === 'implemented');
  const later = PROVIDERS.filter((p) => p.phase !== 'implemented');
  return (
    <>
      <PageHead eyebrow="Conexiones" title="Integraciones" lead="Estado real de cada servicio. Nada aparece como conectado si no lo está." />
      <Notice tone="info">
        Los pagos funcionan solo en modo de prueba: las claves de producción se rechazan automáticamente. Los datos de tarjeta los captura Stripe o Square en su propia página; nunca pasan por SHINOVARE.
      </Notice>
      {rt.db.kind !== 'postgres' ? (
        <Notice tone="warning">
          Esta instancia usa una base de datos de demostración en memoria (PGlite): los cambios se pierden al reiniciar el servidor. Para operar un negocio real se configura <code>DATABASE_URL</code> con un PostgreSQL compartido.
        </Notice>
      ) : null}
      <div className="ctl-integrations">
        {implemented.map((p) => {
          const st = serverStatus(p, process.env, { databaseKind: rt.db.kind });
          const mine = byProvider.get(p.id);
          return (
            <Card key={p.id} title={p.name}>
              <p className="ctl-muted">{p.description}</p>
              <dl className="ctl-dl">
                <dt>Servidor</dt>
                <dd>
                  <Tone tone={PLATFORM_TONE[st]} wrap>
                    {PLATFORM_STATUS_LABEL[st]}
                  </Tone>
                </dd>
                {mine ? (
                  <>
                    <dt>Este negocio</dt>
                    <dd>
                      <Tone tone={mine.status === 'connected' ? 'success' : mine.status === 'error' ? 'danger' : 'neutral'} wrap>
                        {MERCHANT_STATUS_LABEL[mine.status]}
                      </Tone>
                      <span className="ctl-muted"> · modo {mine.mode === 'test' ? 'prueba' : 'producción'}</span>
                    </dd>
                  </>
                ) : null}
                {p.env.length ? (
                  <>
                    <dt>Variables</dt>
                    <dd className="shv-mono ctl-envs">
                      {p.env.map((v, i) => {
                        const more = i < p.env.length - 1;
                        return (
                          <Fragment key={v}>
                            <span className="ctl-env">
                              {envName(v)}
                              {more ? ' ·' : null}
                            </span>
                            {more ? ' ' : null}
                          </Fragment>
                        );
                      })}
                    </dd>
                  </>
                ) : null}
              </dl>
              {p.capabilities.length ? (
                <ul className="ctl-caps" aria-label="Capacidades">
                  {p.capabilities.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              ) : null}
              {(st === 'not_configured' || st === 'blocked_live_key') && p.env.length && p.category !== 'storage' ? (
                <p className="ctl-muted ctl-small">Para activarla, quien administra el servidor define estas variables con claves de prueba. Nunca se piden claves por correo ni en esta pantalla.</p>
              ) : null}
            </Card>
          );
        })}
      </div>
      <Card title="En evaluación y planificadas">
        <ul className="ctl-list">
          {later.map((p) => (
            <li key={p.id}>
              <span>
                <strong>{p.name}</strong> <span className="ctl-muted">· {p.description}</span>
              </span>
              <Tone tone="neutral">{PHASE[p.phase]}</Tone>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
