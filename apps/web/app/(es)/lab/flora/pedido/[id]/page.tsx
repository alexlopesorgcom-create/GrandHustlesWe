import { DEMO, formatInZone, getOrderReceipt, ORDER_STATUS_LABELS, zoneAbbreviation, PAYMENT_STATUS_LABELS, type FloraRibbonAttributes, type FloraWrapAttributes } from '@shinovare/core';
import { BouquetStage } from '@/components/flora/BouquetStage';
import { expandStems } from '@/components/flora/layout';
import { getRuntime } from '@/lib/server/runtime';
import { loadFloraStore } from '@/lib/server/flora';

const money = (c: number, cur: string) => new Intl.NumberFormat('es-US', { style: 'currency', currency: cur }).format(c / 100);

/**
 * Customer receipt. Access requires the idempotency key the customer's own browser generated
 * for the order (unguessable), so order ids alone never expose a receipt.
 */
export default async function Receipt({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ k?: string; paid?: string }> }) {
  const { id } = await params;
  const { k, paid } = await searchParams;
  const rt = await getRuntime();
  const { tenant, catalog, settings } = await loadFloraStore(rt, DEMO.floraSlug);
  let order: Awaited<ReturnType<typeof getOrderReceipt>> | null = null;
  try {
    order = k && /^[0-9a-f-]{36}$/i.test(id) ? await getOrderReceipt(rt.db, tenant.id, id, k) : null;
  } catch {
    order = null;
  }

  // Rebuild the bouquet from the order lines (prices on the receipt are the ones charged, not today's).
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const lines = order?.items.filter((i) => i.productId && byId.has(i.productId)) ?? [];
  const stems = expandStems(
    catalog,
    lines.filter((i) => byId.get(i.productId!)!.kind === 'stem').map((i) => ({ productId: i.productId!, quantity: i.quantity })),
  );
  const wrap = lines.map((i) => byId.get(i.productId!)!).find((c) => c.kind === 'wrap');
  const ribbon = lines.map((i) => byId.get(i.productId!)!).find((c) => c.kind === 'ribbon');
  const hasCard = lines.some((i) => byId.get(i.productId!)!.kind === 'card');

  return (
    <main className="flora flora-receipt">
      <a href="/lab/flora" className="flora-logo">
        Atelier <em>Flora</em>
      </a>
      {!order ? (
        <section>
          <h1 className="flora-title">Comprobante no disponible</h1>
          <p className="flora-sub">El enlace no es válido o el pedido ya no existe (la base de datos de esta demostración es temporal y se reinicia).</p>
          <p>
            <a className="flora-cta" href="/lab/flora">
              Volver a la tienda
            </a>
          </p>
        </section>
      ) : (
        <section aria-labelledby="receipt-title">
          <p className="flora-eyebrow">Comprobante · tienda ficticia</p>
          <h1 id="receipt-title" className="flora-title">
            Pedido nº {order.number}
          </h1>
          {paid ? <p className="flora-sub">Volviste del pago de prueba. El estado del pago cambia solo cuando llega la confirmación firmada del proveedor.</p> : null}
          {stems.length ? (
            <div className="flora-receipt__bouquet">
              <BouquetStage
                stems={stems}
                wrap={wrap ? { id: wrap.id, attrs: wrap.attributes as FloraWrapAttributes } : null}
                ribbon={ribbon ? { id: ribbon.id, attrs: ribbon.attributes as FloraRibbonAttributes } : null}
                cardTo={hasCard ? '' : null}
                reducedMotion={false}
                label={`Tu ramo: ${stems.length} tallos. Las flechas izquierda y derecha lo giran.`}
                hint="Tu ramo, tal como lo compusiste"
              />
            </div>
          ) : null}
          <dl className="flora-totals">
            <dt>Estado</dt>
            <dd>{ORDER_STATUS_LABELS[order.status]}</dd>
            <dt>Pago</dt>
            <dd>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</dd>
            <dt>{order.fulfillment === 'pickup' ? 'Recogida' : 'Entrega'}</dt>
            <dd>{order.scheduledFor ? `${formatInZone(order.scheduledFor, settings.timeZone, { dateStyle: 'medium', timeStyle: 'short' })} (${zoneAbbreviation(settings.timeZone)})` : 'Lo antes posible'}</dd>
          </dl>
          <ul className="flora-done__items">
            {order.items.map((i, n) => (
              <li key={`${n}-${i.name}`}>
                <span>
                  {i.quantity} × {i.name}
                </span>
                <span>{money(i.unitPriceCents * i.quantity, order!.currency)}</span>
              </li>
            ))}
          </ul>
          <dl className="flora-totals">
            <dt>Subtotal</dt>
            <dd>{money(order.subtotalCents, order.currency)}</dd>
            {order.deliveryCents ? (
              <>
                <dt>Entrega</dt>
                <dd>{money(order.deliveryCents, order.currency)}</dd>
              </>
            ) : null}
            {order.taxCents ? (
              <>
                <dt>Impuestos</dt>
                <dd>{money(order.taxCents, order.currency)}</dd>
              </>
            ) : null}
            <dt className="flora-totals__total">Total</dt>
            <dd className="flora-totals__total">{money(order.totalCents, order.currency)}</dd>
          </dl>
          <p className="flora-receipt__note">Atelier Flora es una tienda ficticia de demostración: este pedido no se cobra ni se entrega.</p>
          <p>
            <a className="flora-ghost" href="/lab/flora">
              Volver a la tienda
            </a>
          </p>
        </section>
      )}
    </main>
  );
}
