import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import type { AdminOrder, Paginated } from '@/types/api';
import type { KanbanOrderStatus } from '@/lib/orderWorkflow';
import { OrderKanbanBoard } from '@/components/admin/OrderKanbanBoard';
import { AdminArchivedOrdersSection } from '@/components/admin/AdminArchivedOrdersSection';
import { AdminOrderDetailModal } from '@/components/admin/AdminOrderDetailModal';
import { Select } from '@/components/ui/Select';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { filterTableRows } from '@/lib/tableFilters';
import { KANBAN_ORDER_STATUSES } from '@/lib/orderWorkflow';

export function AdminOrdersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [movingOrderId, setMovingOrderId] = useState<number | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders-board'],
    queryFn: async () => {
      const res = await api.get<Paginated<AdminOrder>>('/admin/orders', {
        params: { page: 1, pageSize: 200 },
      });
      return res.data;
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: KanbanOrderStatus }) => {
      const res = await api.patch<AdminOrder>(`/admin/orders/${id}/status`, { status });
      return res.data;
    },
    onMutate: async ({ id, status }) => {
      setMovingOrderId(id);
      setError(null);
      await queryClient.cancelQueries({ queryKey: ['admin-orders-board'] });
      const previous = queryClient.getQueryData<Paginated<AdminOrder>>(['admin-orders-board']);
      if (previous) {
        queryClient.setQueryData<Paginated<AdminOrder>>(['admin-orders-board'], {
          ...previous,
          items: previous.items.map((o) => (o.id === id ? { ...o, status } : o)),
        });
      }
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['admin-orders-board'], context.previous);
      }
      setError(getErrorMessage(err, t('admin.orderStatusUpdateFailed')));
    },
    onSettled: (_data, _err, vars) => {
      setMovingOrderId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-orders-board'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      if (vars) {
        void queryClient.invalidateQueries({ queryKey: ['admin-order', vars.id] });
      }
    },
  });

  const filteredOrders = useMemo(() => {
    let items = data?.items ?? [];
    if (statusFilter) items = items.filter((o) => o.status === statusFilter);
    return filterTableRows(items, search, [
      (o) => o.reference,
      (o) => o.customerName,
      (o) => o.customerEmail,
    ]);
  }, [data, search, statusFilter]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
  };

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold">{t('admin.orders')}</h1>
      <p className="mb-4 text-sm text-muted">{t('admin.ordersBoardHint')}</p>
      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('admin.ordersSearchPlaceholder')}
        hasFilters={Boolean(search.trim() || statusFilter)}
        onReset={resetFilters}
      >
        <div className="lg:col-span-4">
          <Select
            label={t('common.status')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">{t('admin.allStatuses')}</option>
            {KANBAN_ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>{t(`status.${status}`)}</option>
            ))}
          </Select>
        </div>
      </TableToolbar>
      {error ? (
        <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <OrderKanbanBoard
        orders={filteredOrders}
        movingOrderId={movingOrderId}
        onMove={(orderId, status) => statusMutation.mutate({ id: orderId, status })}
        onOrderSelect={setSelectedOrderId}
      />
      <AdminArchivedOrdersSection
        orders={filteredOrders}
        onOrderSelect={setSelectedOrderId}
      />
      <AdminOrderDetailModal
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
        statusChanging={statusMutation.isPending}
      />
    </div>
  );
}
