import { useMemo } from 'react';
import { useI18n } from '@/features/i18n';
import { formatCurrency, formatDate } from '@/lib/format';
import { ARCHIVED_ORDER_STATUSES } from '@/lib/orderWorkflow';
import type { AdminOrder } from '@/types/api';
import { OrderStatusBadge } from '@/components/ui/Badge';
import { Table } from '@/components/ui/Table';

interface AdminArchivedOrdersTableProps {
  orders: AdminOrder[];
  onOrderSelect: (orderId: number) => void;
}

export function AdminArchivedOrdersTable({ orders, onOrderSelect }: AdminArchivedOrdersTableProps) {
  const { t } = useI18n();

  const archived = useMemo(
    () =>
      orders
        .filter((o) =>
          ARCHIVED_ORDER_STATUSES.includes(o.status as (typeof ARCHIVED_ORDER_STATUSES)[number]),
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders],
  );

  return (
    <Table
      data={archived}
      keyField="id"
      emptyMessage={t('admin.archivedOrdersEmpty')}
      onRowClick={(row) => onOrderSelect(row.id)}
      columns={[
        {
          key: 'reference',
          header: t('orders.reference'),
          render: (row) => <span className="font-mono font-medium">{row.reference}</span>,
        },
        {
          key: 'status',
          header: t('common.status'),
          render: (row) => <OrderStatusBadge status={row.status} />,
        },
        {
          key: 'customer',
          header: t('admin.orderCustomer'),
          render: (row) => row.customerName ?? row.customerEmail ?? '—',
        },
        {
          key: 'total',
          header: t('common.totalLabel'),
          className: 'tabular-nums',
          render: (row) => formatCurrency(row.total),
        },
        {
          key: 'createdAt',
          header: t('common.date'),
          render: (row) => formatDate(row.createdAt),
        },
      ]}
    />
  );
}
