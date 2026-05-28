import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import type { Order, Paginated } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { OrderStatusBadge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export function OrderListPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['orders', page],
    queryFn: async () => {
      const res = await api.get<Paginated<Order>>('/orders', { params: { page, pageSize: 10 } });
      return res.data;
    },
  });

  if (isLoading) return <Spinner />;
  if (isError) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }
  if (!data || data.items.length === 0) {
    return (
      <EmptyState
        icon={<Receipt className="h-6 w-6" />}
        title={t('orders.empty')}
        actionLabel={t('home.heroCta')}
        onAction={() => navigate('/catalog')}
      />
    );
  }

  return (
    <div>
      <PageHeader title={t('orders.title')} icon={<Receipt className="h-6 w-6" />} />
      <Table<Order>
        keyField="id"
        data={data.items}
        emptyMessage={t('orders.empty')}
        onRowClick={(row) => navigate(`/orders/${row.id}`)}
        columns={[
          { key: 'reference', header: t('orders.reference'), render: (row) => (
            <Link to={`/orders/${row.id}`} className="font-medium text-brand-600 hover:underline" onClick={(e) => e.stopPropagation()}>
              {row.reference}
            </Link>
          )},
          { key: 'createdAt', header: t('common.date'), render: (row) => formatDate(row.createdAt) },
          { key: 'status', header: t('common.status'), render: (row) => <OrderStatusBadge status={row.status} /> },
          { key: 'total', header: t('common.totalLabel'), render: (row) => formatCurrency(row.total) },
        ]}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={t('common.back')}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="sm" disabled={page * 10 >= data.total} onClick={() => setPage(page + 1)} aria-label={t('common.next')}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
