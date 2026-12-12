'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, useToast } from '@shinovare/design-system/react';
import { allowedOrderTransitions, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, type OrderStatus, type PaymentStatus } from '@shinovare/core/client';
import { api, ApiError } from '@/lib/client/api';
import { useStoreTime } from './time';

export interface BoardOrder {
  id: string;
  number: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  fulfillment: 'pickup' | 'delivery';
  scheduledFor: string | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  deliveryAddress: string | null;
  deliveryZone: string | null;
  note: string;
  giftMessage: string;
  totalCents: number;
  currency: string;
  createdAt: string;
  items: Array<{ name: string; quantity: number; unitPriceCents: number }>;
}

const COLUMNS: OrderStatus[] = ['received', 'preparing', 'ready', 'out_for_delivery', 'completed'];
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  preparing: 'Empezar a preparar',
  ready: 'Marcar listo',
  out_for_delivery: 'Salió a entregar',
  completed: 'Marcar entregado',
};
const money = (c: number, cur: string) => new Intl.NumberFormat('es-US', { style: 'currency', currency: cur }).format(c / 100);

/**
 * Orders board. Columns follow the order state machine; only transitions the server allows
 * are offered. The board refreshes itself every 15 s (and when the tab regains focus).
 */
export function OrdersBoard({ initial, canWrite }: { initial: BoardOrder[]; canWrite: boolean }) {
  const toast = useToast();
  const [orders, setOrders] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const t = useStoreTime();
  const when = (iso: string | null) => (iso ? t.format(iso, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Lo antes posible');
  // Set after mount: a server-rendered clock would never match the browser's.
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  useEffect(() => setUpdatedAt(new Date()), []);

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ orders: BoardOrder[] }>('/api/control/orders');
      setOrders(r.orders);
      setUpdatedAt(new Date());
    } catch {
      /* keep the last good data; the next tick retries */
    }
  }, []);

  useEffect(() => {
    const t = setInterval(() => !document.hidden && refresh(), 15_000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  const move = async (o: BoardOrder, status: OrderStatus) => {
    if (status === 'cancelled' && !window.confirm(`¿Cancelar el pedido Nº ${o.number}? El inventario se devuelve automáticamente.`)) return;
    setBusy(o.id);
    try {
      const r = await api<{ order: BoardOrder }>(`/api/control/orders/${o.id}/status`, { body: { status } });
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, ...r.order } : x)));
      toast(`Pedido Nº ${o.number}: ${ORDER_STATUS_LABELS[status]}.`, 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo actualizar el pedido.', 'danger');
      refresh();
    } finally {
      setBusy(null);
    }
  };

  const open = orders.find((o) => o.id === openId) ?? null;
  const cancelled = orders.filter((o) => o.status === 'cancelled');

  return (
    <>
      <p className="ctl-muted ctl-board__meta" aria-live="polite">
        {updatedAt ? `Actualizado ${t.time(updatedAt, true)} (${t.zone})` : 'Actualizado'} · se actualiza solo cada 15 s ·{' '}
        <button type="button" className="ctl-link" onClick={refresh}>
          Actualizar ahora
        </button>
      </p>
      <div className="ctl-board" role="region" aria-label="Tablero de pedidos por estado" tabIndex={0}>
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col).slice(0, col === 'completed' ? 8 : 50);
          return (
            <section key={col} className="ctl-board__col" aria-labelledby={`col-${col}`}>
              <h2 id={`col-${col}`}>
                {ORDER_STATUS_LABELS[col]} <span className="shv-num">{orders.filter((o) => o.status === col).length}</span>
              </h2>
              {list.length === 0 ? <p className="ctl-board__empty">Sin pedidos</p> : null}
              <ul>
                {list.map((o) => {
                  const next = allowedOrderTransitions(o.status, o.fulfillment).filter((s) => s !== 'cancelled');
                  const canCancel = allowedOrderTransitions(o.status, o.fulfillment).includes('cancelled');
                  return (
                    <li key={o.id} className="ctl-order" data-busy={busy === o.id || undefined}>
                      <button type="button" className="ctl-order__open" onClick={() => setOpenId(o.id)} aria-haspopup="dialog">
                        <span className="ctl-order__num">Nº {o.number}</span>
                        <span className="ctl-order__who">{o.customerName}</span>
                        <span className="ctl-order__when">
                          {o.fulfillment === 'pickup' ? 'Recoger' : 'Entrega'} · {when(o.scheduledFor)}
                        </span>
                        <span className="ctl-order__items">
                          {o.items
                            .filter((i) => !i.name.startsWith('Diseño'))
                            .slice(0, 3)
                            .map((i) => `${i.quantity}× ${i.name}`)
                            .join(' · ')}
                          {o.items.length > 4 ? ' …' : ''}
                        </span>
                        <span className="ctl-order__foot">
                          <strong className="shv-num">{money(o.totalCents, o.currency)}</strong>
                          <span className="shv-status" data-tone={o.paymentStatus === 'paid' ? 'success' : o.paymentStatus === 'amount_mismatch' || o.paymentStatus === 'failed' ? 'danger' : 'neutral'}>
                            {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                          </span>
                        </span>
                        {o.giftMessage ? <span className="ctl-order__gift">Con tarjeta de dedicatoria</span> : null}
                      </button>
                      {canWrite && (next.length || canCancel) ? (
                        <div className="ctl-order__actions">
                          {next.map((s) => (
                            <Button key={s} size="s" variant={s === next[0] ? 'primary' : 'secondary'} onClick={() => move(o, s)} disabled={busy === o.id}>
                              {NEXT_LABEL[s] ?? ORDER_STATUS_LABELS[s]}
                            </Button>
                          ))}
                          {canCancel ? (
                            <button type="button" className="ctl-link ctl-link--danger" onClick={() => move(o, 'cancelled')} disabled={busy === o.id}>
                              Cancelar
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {cancelled.length ? <p className="ctl-muted">Cancelados recientes: {cancelled.map((o) => `Nº ${o.number}`).join(', ')}.</p> : null}

      {open ? (
        <div className="ctl-drawer" role="dialog" aria-modal="true" aria-labelledby="order-title" onKeyDown={(e) => e.key === 'Escape' && setOpenId(null)}>
          <button type="button" className="ctl-drawer__scrim" aria-label="Cerrar" onClick={() => setOpenId(null)} />
          <div className="ctl-drawer__panel">
            <header>
              <p className="ctl-eyebrow">{ORDER_STATUS_LABELS[open.status]}</p>
              <h2 id="order-title">Pedido Nº {open.number}</h2>
              <button type="button" className="ctl-drawer__close" onClick={() => setOpenId(null)} autoFocus>
                Cerrar
              </button>
            </header>
            <dl className="ctl-dl">
              <dt>Cliente</dt>
              <dd>{open.customerName}</dd>
              {open.customerEmail ? (
                <>
                  <dt>Correo</dt>
                  <dd>
                    <a href={`mailto:${open.customerEmail}`}>{open.customerEmail}</a>
                  </dd>
                </>
              ) : null}
              {open.customerPhone ? (
                <>
                  <dt>Teléfono</dt>
                  <dd>
                    <a href={`tel:${open.customerPhone}`}>{open.customerPhone}</a>
                  </dd>
                </>
              ) : null}
              <dt>{open.fulfillment === 'pickup' ? 'Recogida' : 'Entrega'}</dt>
              <dd>{when(open.scheduledFor)}</dd>
              {open.deliveryAddress ? (
                <>
                  <dt>Dirección</dt>
                  <dd>
                    {open.deliveryAddress}
                    {open.deliveryZone ? ` · ${open.deliveryZone}` : ''}
                  </dd>
                </>
              ) : null}
              <dt>Pago</dt>
              <dd>{PAYMENT_STATUS_LABELS[open.paymentStatus]}</dd>
            </dl>
            <ul className="ctl-lines">
              {open.items.map((i, n) => (
                <li key={n}>
                  <span>
                    {i.quantity} × {i.name}
                  </span>
                  <span className="shv-num">{money(i.unitPriceCents * i.quantity, open.currency)}</span>
                </li>
              ))}
              <li className="ctl-lines__total">
                <span>Total</span>
                <span className="shv-num">{money(open.totalCents, open.currency)}</span>
              </li>
            </ul>
            {open.giftMessage ? (
              <blockquote className="ctl-gift">
                <p>{open.giftMessage}</p>
              </blockquote>
            ) : null}
            {open.note ? (
              <p>
                <strong>Nota del cliente:</strong> {open.note}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
