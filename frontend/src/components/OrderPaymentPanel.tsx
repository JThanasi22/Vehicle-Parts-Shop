import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CreditCard, Wallet } from 'lucide-react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export type PaymentMethod = 'stripe' | 'cash_on_pickup';

interface OrderPaymentPanelProps {
  orderId: number;
  orderReference: string;
  onComplete?: (reference: string, paymentMethod: PaymentMethod) => void;
  cashOnPickupPending?: boolean;
  showMethodChoice?: boolean;
}

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

interface CardPaymentFormProps {
  orderId: number;
  orderReference: string;
  onSuccess: () => void;
}

function CardPaymentForm({ orderId, orderReference, onSuccess }: CardPaymentFormProps) {
  const { t } = useI18n();
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setProcessing(true);
    setError('');
    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    });
    if (stripeError) {
      setError(stripeError.message ?? t('checkout.paymentError'));
      setProcessing(false);
      return;
    }
    try {
      await api.post(`/orders/${orderId}/confirm-pay`);
    } catch (err) {
      setError(getErrorMessage(err, t('checkout.paymentError')));
      setProcessing(false);
      return;
    }
    onSuccess();
  };

  return (
    <div className="space-y-4">
      <PaymentElement />
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <Button className="w-full" loading={processing} onClick={handlePay}>
        {processing ? t('checkout.processing') : t('checkout.payButton')}
      </Button>
      <p className="text-xs text-muted">{orderReference}</p>
    </div>
  );
}

export function OrderPaymentPanel({
  orderId,
  orderReference,
  onComplete,
  cashOnPickupPending = false,
  showMethodChoice = true,
}: OrderPaymentPanelProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const finish = (paymentMethod: PaymentMethod) => {
    void queryClient.invalidateQueries({ queryKey: ['order'] });
    onComplete?.(orderReference, paymentMethod);
  };

  const startCardPayment = async () => {
    if (!stripePromise) {
      setError(t('checkout.stripeMissing'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post<{ clientSecret: string }>(`/orders/${orderId}/pay`);
      setClientSecret(res.data.clientSecret);
      setMethod('stripe');
    } catch (err) {
      setError(getErrorMessage(err, t('checkout.paymentError')));
    } finally {
      setLoading(false);
    }
  };

  const confirmCashOnPickup = async () => {
    setLoading(true);
    setError('');
    try {
      await api.post(`/orders/${orderId}/pay-cash`);
      finish('cash_on_pickup');
    } catch (err) {
      setError(getErrorMessage(err, t('checkout.paymentError')));
    } finally {
      setLoading(false);
    }
  };

  if (cashOnPickupPending && !showMethodChoice) {
    return (
      <Card title={t('checkout.payTitle')}>
        <p className="text-sm text-muted">{t('checkout.cashOnPickupPending')}</p>
      </Card>
    );
  }

  if (method === 'stripe' && clientSecret && stripePromise) {
    return (
      <Card title={t('checkout.payTitle')}>
        <Elements stripe={stripePromise} options={{ clientSecret }}>
          <CardPaymentForm
            orderId={orderId}
            orderReference={orderReference}
            onSuccess={() => finish('stripe')}
          />
        </Elements>
      </Card>
    );
  }

  if (method === 'cash_on_pickup') {
    return (
      <Card title={t('checkout.payTitle')}>
        <div className="space-y-4">
          <p className="text-sm text-muted">{t('checkout.cashOnPickupHint')}</p>
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setMethod(null)}>
              {t('common.back')}
            </Button>
            <Button className="flex-1" loading={loading} onClick={confirmCashOnPickup}>
              {t('checkout.confirmCashOnPickup')}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (showMethodChoice) {
    return (
      <Card title={t('checkout.payTitle')}>
        <div className="space-y-4">
          <p className="text-sm font-medium text-fg">{t('checkout.paymentMethod')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void startCardPayment()}
              disabled={loading}
              className="flex flex-col items-center gap-2 rounded-xl border border-line bg-page p-4 text-sm font-medium text-fg transition-colors hover:border-brand-500 hover:bg-brand-50/50 dark:hover:bg-brand-900/20"
            >
              <CreditCard className="h-6 w-6 text-brand-600" />
              {t('checkout.methodCard')}
            </button>
            <button
              type="button"
              onClick={() => setMethod('cash_on_pickup')}
              disabled={loading}
              className="flex flex-col items-center gap-2 rounded-xl border border-line bg-page p-4 text-sm font-medium text-fg transition-colors hover:border-brand-500 hover:bg-brand-50/50 dark:hover:bg-brand-900/20"
            >
              <Wallet className="h-6 w-6 text-brand-600" />
              {t('checkout.methodCashOnPickup')}
            </button>
          </div>
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          {loading && <p className="text-sm text-muted">{t('checkout.processing')}</p>}
        </div>
      </Card>
    );
  }

  return (
    <Card title={t('checkout.payTitle')}>
      <div className="space-y-4">
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <Button className="w-full" loading={loading} onClick={startCardPayment}>
          {t('checkout.continueToCard')}
        </Button>
      </div>
    </Card>
  );
}
