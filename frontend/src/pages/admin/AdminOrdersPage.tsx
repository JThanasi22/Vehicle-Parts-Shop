import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency, formatDate, formatOrderStatus } from '@/lib/format';
import type { Order, Paginated } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';

export function AdminOrdersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', page],
    queryFn: async () => {
      const res = await api.get<Paginated<Order>>('/admin/orders', { params: { page, pageSize: 20 } });
      return res.data;
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await api.patch<Order>(`/admin/orders/${id}/status`, { status });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    },
  });

  if (isLoading) return <Spinner />;

  const statuses = ['CREATED', 'PAID', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('admin.orders')}</h1>
      <Table<Order>
        keyField="id"
        data={data?.items ?? []}
        columns={[
          { key: 'reference', header: t('orders.reference') },
          { key: 'createdAt', header: t('common.date'), render: (row) => formatDate(row.createdAt) },
          { key: 'status', header: t('common.status'), render: (row) => (
            <Select
              value={row.status}
              onChange={(e) => statusMutation.mutate({ id: row.id, status: e.target.value })}
              className="min-w-[9rem] py-1.5"
            >
              {statuses.map((s) => (
                <option key={s} value={s}>{formatOrderStatus(s)}</option>
              ))}
            </Select>
          )},
          { key: 'total', header: t('common.totalLabel'), render: (row) => formatCurrency(row.total) },
        ]}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Button>
        <Button variant="secondary" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(page + 1)}>→</Button>
      </div>
    </div>
  );
}
