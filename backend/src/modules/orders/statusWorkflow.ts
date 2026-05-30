import type { OrderStatus } from '../../types/index.js';
import { AppError } from '../../types/index.js';

export const OPERATOR_ORDER_STATUSES = [
  'CREATED',
  'PAID',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const satisfies readonly OrderStatus[];

export type OperatorOrderStatus = (typeof OPERATOR_ORDER_STATUSES)[number];

const TRANSITIONS: Record<OperatorOrderStatus, OperatorOrderStatus[]> = {
  CREATED: ['PAID', 'CANCELLED'],
  PAID: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  const allowed = TRANSITIONS[from as OperatorOrderStatus];
  if (!allowed) return false;
  return (allowed as readonly OrderStatus[]).includes(to);
}

export function assertOrderStatusTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) return;
  if (!canTransitionOrderStatus(from, to)) {
    throw new AppError(
      400,
      'INVALID_STATUS_TRANSITION',
      'Ky kalim statusi nuk lejohet. Përdorni hapin e radhës në rrjedhën e punës.',
    );
  }
}

export function getAllowedOrderTransitions(from: OrderStatus): OrderStatus[] {
  return [...(TRANSITIONS[from as OperatorOrderStatus] ?? [])];
}
