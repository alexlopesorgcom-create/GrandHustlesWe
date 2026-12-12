/** Pure order-status data, safe to import from client components. */
export const ORDER_STATUSES = ['received', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  received: 'Recibido',
  preparing: 'En preparación',
  ready: 'Listo',
  out_for_delivery: 'En camino',
  completed: 'Entregado',
  cancelled: 'Cancelado',
};

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  received: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'completed', 'cancelled'],
  out_for_delivery: ['completed'],
  completed: [],
  cancelled: [],
};

export function allowedOrderTransitions(status: OrderStatus, fulfillment: 'pickup' | 'delivery'): OrderStatus[] {
  return TRANSITIONS[status].filter((s) => !(s === 'out_for_delivery' && fulfillment === 'pickup'));
}
