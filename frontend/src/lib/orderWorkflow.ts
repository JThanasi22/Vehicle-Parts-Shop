export const ACTIVE_KANBAN_STATUSES = ['CREATED', 'PAID', 'PREPARING', 'SHIPPED'] as const;

export const ARCHIVED_ORDER_STATUSES = ['DELIVERED', 'CANCELLED'] as const;

export const KANBAN_ORDER_STATUSES = [
  ...ACTIVE_KANBAN_STATUSES,
  ...ARCHIVED_ORDER_STATUSES,
] as const;

export type ActiveKanbanStatus = (typeof ACTIVE_KANBAN_STATUSES)[number];
export type ArchivedOrderStatus = (typeof ARCHIVED_ORDER_STATUSES)[number];
export type KanbanOrderStatus = (typeof KANBAN_ORDER_STATUSES)[number];

const TRANSITIONS: Record<KanbanOrderStatus, KanbanOrderStatus[]> = {
  CREATED: ['PAID', 'CANCELLED'],
  PAID: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(from: string, to: string): boolean {
  if (from === to) return false;
  const allowed = TRANSITIONS[from as KanbanOrderStatus];
  if (!allowed) return false;
  return allowed.includes(to as KanbanOrderStatus);
}

export function canDragOrder(status: string): boolean {
  const allowed = TRANSITIONS[status as KanbanOrderStatus];
  return (allowed?.length ?? 0) > 0;
}

export function getOrderArchiveAction(
  orderStatus: string,
): 'DELIVERED' | 'CANCELLED' | null {
  if (orderStatus === 'SHIPPED') return 'DELIVERED';
  if (orderStatus === 'CREATED' || orderStatus === 'PAID' || orderStatus === 'PREPARING') {
    return 'CANCELLED';
  }
  return null;
}
