import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import type { Order, Paginated } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { OrderStatusBadge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

const ORDER_STATUSES = ['CREATED', 'PAID', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

export function OrderListPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['orders', page, search, statusFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 10 };
      const q = search.trim();
      if (q) params.q = q;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get<Paginated<Order>>('/orders', { params });
      return res.data;
    },
  });

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPage(1);
  };

  const hasFilters = Boolean(search.trim() || statusFilter);
  const items = data?.items ?? [];

  if (isLoading) return <Spinner />;
  if (isError) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  return (
    <div>
      <PageHeader title={t('orders.title')} icon={<Receipt className="h-6 w-6" />} />
      <TableToolbar
        search={search}
        onSearchChange={(value) => { setSearch(value); setPage(1); }}
        searchPlaceholder={t('admin.ordersSearchPlaceholder')}
        hasFilters={hasFilters}
        onReset={resetFilters}
      >
        <div className="lg:col-span-4">
          <Select
            label={t('common.status')}
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <option value="">{t('admin.allStatuses')}</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>{t(`status.${status}`)}</option>
            ))}
          </Select>
        </div>
      </TableToolbar>
      {items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title={hasFilters ? t('catalog.noResults') : t('orders.empty')}
          actionLabel={hasFilters ? undefined : t('home.heroCta')}
          onAction={hasFilters ? undefined : () => navigate('/catalog')}
        />
      ) : (
        <div className={isFetching ? 'opacity-60 transition-opacity' : undefined}>
          <Table<Order>
            keyField="id"
            data={items}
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
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-sm text-muted">
              {data ? `${items.length} / ${data.total}` : null}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={t('common.back')}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="sm" disabled={!data || page * 10 >= data.total} onClick={() => setPage(page + 1)} aria-label={t('common.next')}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
