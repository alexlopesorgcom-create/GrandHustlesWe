/**
 * Payment state machine — pure and provider-agnostic. Providers (Stripe, Square) translate
 * their webhook events into PaymentEvent; reconciliation applies them to the order.
 *
 * Guarantees:
 *  - Idempotent: replaying the same event never changes the outcome.
 *  - Monotonic: a paid order never regresses to pending/unpaid/failed because of a late or
 *    out-of-order event.
 *  - Amount-checked: a "succeeded" payment whose amount/currency differs from the order total
 *    is flagged `amount_mismatch` for human review instead of being marked paid.
 */
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded' | 'partially_refunded' | 'amount_mismatch';

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Sin pagar',
  pending: 'Pago en proceso',
  paid: 'Pagado',
  failed: 'Pago fallido',
  refunded: 'Reembolsado',
  partially_refunded: 'Reembolso parcial',
  amount_mismatch: 'Importe no coincide (revisión manual)',
};

export type PaymentEvent =
  | { kind: 'checkout_started' }
  | { kind: 'payment_succeeded'; amountCents: number; currency: string }
  | { kind: 'payment_failed' }
  | { kind: 'refunded'; refundedTotalCents: number };

export interface PaymentTransition {
  status: PaymentStatus;
  changed: boolean;
  reason: string;
}

export function nextPaymentStatus(
  current: PaymentStatus,
  event: PaymentEvent,
  order: { totalCents: number; currency: string },
): PaymentTransition {
  const keep = (reason: string): PaymentTransition => ({ status: current, changed: false, reason });
  const to = (status: PaymentStatus, reason: string): PaymentTransition => ({ status, changed: status !== current, reason });

  switch (event.kind) {
    case 'checkout_started':
      return current === 'unpaid' || current === 'failed' ? to('pending', 'Pago iniciado') : keep('Pago ya en curso o resuelto');
    case 'payment_succeeded': {
      if (current === 'paid') return keep('Evento duplicado: el pedido ya estaba pagado');
      if (current === 'refunded' || current === 'partially_refunded') return keep('Evento tardío ignorado: el pedido ya tiene reembolsos');
      if (event.amountCents !== order.totalCents || event.currency.toUpperCase() !== order.currency.toUpperCase()) {
        return to('amount_mismatch', `Monto recibido ${event.amountCents} ${event.currency} ≠ total ${order.totalCents} ${order.currency}`);
      }
      return to('paid', 'Pago confirmado por el proveedor');
    }
    case 'payment_failed':
      return current === 'pending' || current === 'unpaid' ? to('failed', 'El proveedor rechazó el pago') : keep('Fallo ignorado: estado ya resuelto');
    case 'refunded': {
      if (current !== 'paid' && current !== 'partially_refunded') return keep('Reembolso ignorado: el pedido no estaba pagado');
      if (event.refundedTotalCents <= 0) return keep('Reembolso sin monto');
      return event.refundedTotalCents >= order.totalCents
        ? to('refunded', 'Reembolso total')
        : to('partially_refunded', `Reembolso parcial de ${event.refundedTotalCents}`);
    }
  }
}
