import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { PaymentMethod } from '@/components/OrderPaymentPanel';

export function OrderConfirmedPage() {
  const { t } = useI18n();
  const location = useLocation();
  const state = (location.state as { reference?: string; paymentMethod?: PaymentMethod } | null);
  const reference = state?.reference ?? '—';
  const isCash = state?.paymentMethod === 'cash_on_pickup';

  return (
    <div className="mx-auto max-w-lg px-4 py-12 text-center">
      <Card>
        <div className="space-y-4">
          <div className="flex justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-400">
              <CheckCircle2 className="h-9 w-9" />
            </span>
          </div>
          <h1 className="text-2xl font-bold text-green-700 dark:text-green-400">{t('orderConfirmed.title')}</h1>
          <p className="text-muted">{isCash ? t('orderConfirmed.cashSubtitle') : t('orderConfirmed.subtitle')}</p>
          <div className="rounded-lg bg-page px-4 py-3">
            <p className="text-sm text-muted">{t('orderConfirmed.reference')}</p>
            <p className="text-xl font-bold text-brand-600">{reference}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/orders">
              <Button variant="secondary">{t('orderConfirmed.viewOrder')}</Button>
            </Link>
            <Link to="/catalog">
              <Button>{t('orderConfirmed.continueShopping')}</Button>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
