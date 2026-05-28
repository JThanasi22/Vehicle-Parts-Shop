import { useQuery } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { AdminStats } from '@/types/api';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';

export function AdminDashboardPage() {
  const { t } = useI18n();

  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const res = await api.get<AdminStats>('/admin/stats/overview');
      return res.data;
    },
  });

  if (isLoading) return <Spinner />;
  if (isError || !stats) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  const cards = [
    { label: t('admin.statsOrdersToday'), value: stats.ordersToday.toString() },
    { label: t('admin.statsRevenueToday'), value: formatCurrency(stats.revenueToday) },
    { label: t('admin.statsLowStock'), value: stats.lowStockCount.toString() },
    { label: t('admin.statsPendingShipments'), value: stats.pendingShipments.toString() },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('admin.dashboard')}</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <p className="text-sm text-gray-500">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-brand-700">{card.value}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
