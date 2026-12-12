import {
  ConflictError,
  ValidationError,
  applyPaymentEvent,
  createStorefrontOrder,
  floraCompositionSchema,
  fromZod,
  getStoreSettings,
  listPublicCatalog,
  pricingRules,
  publicContext,
  quoteFlora,
} from '@shinovare/core';
import { createCheckoutSession, platformStatus, PROVIDERS } from '@shinovare/integrations';
import { json, limit, readJson, route } from '@/lib/server/http';
import { merchantBySlug, toFloraCatalog } from '@/lib/server/flora';

interface Body {
  idempotencyKey?: unknown;
  composition?: unknown;
  fulfillment?: unknown;
  scheduledFor?: unknown;
  customer?: unknown;
  deliveryAddress?: unknown;
  deliveryZoneId?: unknown;
  note?: unknown;
}

/**
 * Storefront order for a composed bouquet. The client sends only ids and quantities: the server
 * re-validates the composition, prices every line from the database, decrements stock
 * atomically and replays the original order for a repeated idempotency key.
 */
export const POST = route<{ tenant: string }>(async (req, { rt, params, ip }) => {
  const tenant = await merchantBySlug(rt, params.tenant);
  await limit(rt.limiters.orders, `order:${ip}`);
  const body = await readJson<Body>(req);
  const settings = await getStoreSettings(rt.db, tenant.id);
  if (!settings.acceptOrders) throw new ConflictError('La tienda no acepta pedidos en este momento.');
  const comp = floraCompositionSchema.safeParse(body.composition);
  if (!comp.success) throw fromZod(comp.error);
  const catalog = toFloraCatalog(await listPublicCatalog(rt.db, tenant.id), tenant.slug);
  const quote = quoteFlora(catalog, comp.data, { designFeeCents: settings.designFeeCents });
  if (!quote.ok) throw new ValidationError(quote.issues[0]!.message, { issues: quote.issues });

  const items = quote.lines.filter((l) => l.productId).map((l) => ({ productId: l.productId!, quantity: l.quantity }));
  const serverLines = quote.lines.filter((l) => !l.productId).map((l) => ({ name: l.name, unitPriceCents: l.unitPriceCents, quantity: l.quantity }));
  const card = comp.data.card;
  const giftMessage = card && (card.message || card.to) ? [card.to && `Para: ${card.to}`, card.message, card.from && `De: ${card.from}`].filter(Boolean).join('\n') : undefined;

  const { order, replayed } = await createStorefrontOrder(
    rt.db,
    publicContext(tenant, ip),
    {
      idempotencyKey: body.idempotencyKey,
      items,
      fulfillment: body.fulfillment,
      scheduledFor: body.scheduledFor,
      customer: body.customer,
      deliveryAddress: body.deliveryAddress,
      deliveryZoneId: body.deliveryZoneId,
      note: body.note,
      giftMessage,
      options: { composition: comp.data },
    },
    pricingRules(settings),
    serverLines,
  );

  // Online payment only with a Stripe TEST key; otherwise say exactly why there is no payment.
  let payment: { mode: 'none' | 'stripe_checkout'; url?: string; reason: string } = {
    mode: 'none',
    reason: 'El pago en línea no está activado: Stripe y Square están pendientes de credenciales de prueba',
  };
  const stripe = PROVIDERS.find((p) => p.id === 'stripe')!;
  if (platformStatus(stripe, process.env) === 'configured' && order.paymentStatus !== 'paid') {
    const origin = req.nextUrl.origin;
    const session = await createCheckoutSession({
      secretKey: process.env.STRIPE_SECRET_KEY!,
      orderId: order.id,
      tenantId: tenant.id,
      currency: order.currency,
      lines: [{ name: `Pedido ${order.number} · Atelier Flora`, unitAmountCents: order.totalCents, quantity: 1 }],
      successUrl: `${origin}/lab/flora/pedido/${order.id}?k=${encodeURIComponent(String(body.idempotencyKey))}&paid=1`,
      cancelUrl: `${origin}/lab/flora?cancelled=1`,
      customerEmail: order.customerEmail,
    });
    await applyPaymentEvent(rt.db, tenant.id, order.id, { kind: 'checkout_started' }, { provider: 'stripe', reference: session.id });
    payment = { mode: 'stripe_checkout', url: session.url, reason: 'Pago de prueba con Stripe (modo test)' };
  }

  return json(
    {
      order: {
        id: order.id,
        number: order.number,
        status: order.status,
        paymentStatus: order.paymentStatus,
        fulfillment: order.fulfillment,
        scheduledFor: order.scheduledFor,
        subtotalCents: order.subtotalCents,
        deliveryCents: order.deliveryCents,
        taxCents: order.taxCents,
        totalCents: order.totalCents,
        currency: order.currency,
        items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPriceCents: i.unitPriceCents })),
      },
      receiptKey: body.idempotencyKey,
      replayed,
      payment,
    },
    { status: replayed ? 200 : 201 },
  );
});
