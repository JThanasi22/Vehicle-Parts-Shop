import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Calendar, GripVertical, MoreHorizontal, User } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { formatCurrency, formatDate, formatOrderStatus } from '@/lib/format';
import {
  ACTIVE_KANBAN_STATUSES,
  canDragOrder,
  canTransitionOrderStatus,
  type ActiveKanbanStatus,
  type KanbanOrderStatus,
} from '@/lib/orderWorkflow';
import type { AdminOrder } from '@/types/api';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/Button';

const KANBAN_CARD_SLOT_PX = 132;
const KANBAN_CARD_GAP_PX = 12;
const KANBAN_VISIBLE_CARDS = 5;
const KANBAN_COLUMN_MAX_HEIGHT =
  KANBAN_VISIBLE_CARDS * KANBAN_CARD_SLOT_PX + (KANBAN_VISIBLE_CARDS - 1) * KANBAN_CARD_GAP_PX;

interface OrderKanbanBoardProps {
  orders: AdminOrder[];
  onMove: (orderId: number, status: KanbanOrderStatus) => void;
  onOrderSelect: (orderId: number) => void;
  movingOrderId: number | null;
}

const COLUMN_ACCENT: Record<ActiveKanbanStatus, string> = {
  CREATED: 'bg-faint',
  PAID: 'bg-sky-500',
  PREPARING: 'bg-amber-500',
  SHIPPED: 'bg-brand-500',
};

const COLUMN_HEADER_BG: Record<ActiveKanbanStatus, string> = {
  CREATED: 'from-faint/20 to-transparent dark:from-faint/10',
  PAID: 'from-sky-500/15 to-transparent',
  PREPARING: 'from-amber-500/15 to-transparent',
  SHIPPED: 'from-brand-500/15 to-transparent',
};

interface OrderKanbanCardProps {
  order: AdminOrder;
  accentClass: string;
  openHint: string;
  draggable: boolean;
  isMoving: boolean;
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpenDetails: () => void;
}

function OrderKanbanCard({
  order,
  accentClass,
  openHint,
  draggable,
  isMoving,
  isDragging,
  onDragStart,
  onDragEnd,
  onOpenDetails,
}: OrderKanbanCardProps) {
  const { t } = useI18n();
  const dragMovedRef = useRef(false);

  const handleCardClick = () => {
    if (dragMovedRef.current) return;
    onOpenDetails();
  };

  return (
    <div
      draggable={draggable && !isMoving}
      onDragStart={() => {
        dragMovedRef.current = false;
        onDragStart();
      }}
      onDrag={() => {
        dragMovedRef.current = true;
      }}
      onDragEnd={onDragEnd}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={openHint}
      className={clsx(
        'group relative shrink-0 overflow-hidden rounded-xl border border-line bg-card shadow-card transition-all duration-200',
        'cursor-pointer hover:-translate-y-0.5 hover:border-brand-300/60 hover:shadow-lift',
        draggable && 'active:cursor-grabbing',
        !draggable && 'opacity-95',
        isMoving && 'pointer-events-none scale-[0.98] opacity-50',
        isDragging && 'ring-2 ring-brand-400 ring-offset-2 ring-offset-page',
      )}
      style={{ minHeight: KANBAN_CARD_SLOT_PX }}
    >
      <span className={clsx('absolute inset-y-0 left-0 w-1', accentClass)} aria-hidden />
      <div className="p-4 pl-5">
        <div className="mb-3 flex items-start justify-between gap-1">
          <p className="font-mono text-sm font-semibold tracking-tight text-fg">{order.reference}</p>
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100"
              aria-label={t('admin.orderDetails')}
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetails();
              }}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
            {draggable ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-md text-faint opacity-0 transition-opacity group-hover:opacity-100">
                <GripVertical className="h-4 w-4" aria-hidden />
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Calendar className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
          <span>{formatDate(order.createdAt)}</span>
        </div>
        <p className="mt-3 text-lg font-semibold tabular-nums text-fg">{formatCurrency(order.total)}</p>
        {order.customerName || order.customerEmail ? (
          <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-muted">
            <User className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            <span className="truncate">{order.customerName ?? order.customerEmail}</span>
          </div>
        ) : null}
        <p className="mt-3 text-[11px] leading-snug text-faint">{openHint}</p>
      </div>
    </div>
  );
}

export function OrderKanbanBoard({
  orders,
  onMove,
  onOrderSelect,
  movingOrderId,
}: OrderKanbanBoardProps) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState<{ orderId: number; fromStatus: string } | null>(null);
  const [dropTarget, setDropTarget] = useState<ActiveKanbanStatus | null>(null);

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(
      ACTIVE_KANBAN_STATUSES.map((s) => [s, [] as AdminOrder[]]),
    ) as Record<ActiveKanbanStatus, AdminOrder[]>;
    for (const order of orders) {
      if (ACTIVE_KANBAN_STATUSES.includes(order.status as ActiveKanbanStatus)) {
        map[order.status as ActiveKanbanStatus].push(order);
      }
    }
    return map;
  }, [orders]);

  const handleDragStart = (order: AdminOrder) => {
    if (!canDragOrder(order.status)) return;
    setDragging({ orderId: order.id, fromStatus: order.status });
  };

  const handleDragEnd = () => {
    setDragging(null);
    setDropTarget(null);
  };

  const handleDragOver = (e: DragEvent, columnStatus: ActiveKanbanStatus) => {
    if (!dragging) return;
    if (!canTransitionOrderStatus(dragging.fromStatus, columnStatus)) return;
    e.preventDefault();
    setDropTarget(columnStatus);
  };

  const handleDrop = (e: DragEvent, columnStatus: ActiveKanbanStatus) => {
    e.preventDefault();
    if (!dragging) return;
    if (!canTransitionOrderStatus(dragging.fromStatus, columnStatus)) return;
    onMove(dragging.orderId, columnStatus);
    setDragging(null);
    setDropTarget(null);
  };

  return (
    <div className="kanban-scroll flex gap-5 overflow-x-auto pb-2 pt-1">
      {ACTIVE_KANBAN_STATUSES.map((columnStatus) => {
        const columnOrders = byStatus[columnStatus];
        const isValidDrop =
          dragging != null && canTransitionOrderStatus(dragging.fromStatus, columnStatus);
        const isActiveTarget = dropTarget === columnStatus && isValidDrop;
        const accent = COLUMN_ACCENT[columnStatus];
        const scrollable = columnOrders.length > KANBAN_VISIBLE_CARDS;
        const openHint = t('admin.clickToOpenOrder');

        return (
          <div
            key={columnStatus}
            className={clsx(
              'flex w-[17.5rem] shrink-0 flex-col rounded-2xl border border-line bg-page/80 shadow-soft backdrop-blur-sm',
              isActiveTarget && 'border-brand-400 bg-brand-500/5 ring-2 ring-brand-400/40',
              dragging && !isValidDrop && 'opacity-50 saturate-50',
            )}
            onDragOver={(e) => handleDragOver(e, columnStatus)}
            onDragLeave={() => setDropTarget(null)}
            onDrop={(e) => handleDrop(e, columnStatus)}
          >
            <div
              className={clsx(
                'relative shrink-0 overflow-hidden rounded-t-2xl border-b border-line bg-gradient-to-b px-4 py-3.5',
                COLUMN_HEADER_BG[columnStatus],
              )}
            >
              <span className={clsx('absolute inset-y-0 left-0 w-1', accent)} aria-hidden />
              <div className="flex items-center justify-between gap-2 pl-2">
                <h2 className="text-sm font-semibold text-fg">{formatOrderStatus(columnStatus)}</h2>
                <span
                  className={clsx(
                    'inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full px-2 text-xs font-semibold tabular-nums',
                    columnOrders.length > 0
                      ? 'bg-card text-fg shadow-soft'
                      : 'bg-page text-faint',
                  )}
                >
                  {columnOrders.length}
                </span>
              </div>
            </div>
            <div
              className={clsx(
                'flex flex-col gap-3 p-3',
                columnOrders.length === 0 && 'min-h-[14rem]',
                scrollable && 'kanban-column-scroll overflow-y-auto overflow-x-hidden',
              )}
              style={scrollable ? { maxHeight: KANBAN_COLUMN_MAX_HEIGHT } : undefined}
            >
              {columnOrders.map((order) => (
                <OrderKanbanCard
                  key={order.id}
                  order={order}
                  accentClass={accent}
                  openHint={openHint}
                  draggable={canDragOrder(order.status)}
                  isMoving={movingOrderId === order.id}
                  isDragging={dragging?.orderId === order.id}
                  onDragStart={() => handleDragStart(order)}
                  onDragEnd={handleDragEnd}
                  onOpenDetails={() => onOrderSelect(order.id)}
                />
              ))}
              {columnOrders.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line/80 bg-card/40 px-3 py-8">
                  <p className="text-center text-xs leading-relaxed text-faint">
                    {t('admin.ordersColumnEmpty')}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
