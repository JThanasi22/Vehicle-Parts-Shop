import { useI18n } from '@/features/i18n';
import type { AdminOrder } from '@/types/api';
import { AdminArchivedOrdersTable } from './AdminArchivedOrdersTable';

interface AdminArchivedOrdersSectionProps {
  orders: AdminOrder[];
  onOrderSelect: (orderId: number) => void;
}

export function AdminArchivedOrdersSection({ orders, onOrderSelect }: AdminArchivedOrdersSectionProps) {
  const { t } = useI18n();

  return (
    <section className="mt-10">
      <h2 className="mb-1 text-lg font-semibold text-fg">{t('admin.archivedOrdersTitle')}</h2>
      <p className="mb-4 text-sm text-muted">{t('admin.archivedOrdersHint')}</p>
      <AdminArchivedOrdersTable orders={orders} onOrderSelect={onOrderSelect} />
    </section>
  );
}
