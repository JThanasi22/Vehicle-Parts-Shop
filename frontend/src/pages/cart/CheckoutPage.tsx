import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '@/features/i18n';
import { useCartStore } from '@/features/cart/store';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { Order, ShippingQuote } from '@/types/api';
import { OrderPaymentPanel } from '@/components/OrderPaymentPanel';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';

interface CheckoutState {
  addressId: number;
  quote: ShippingQuote;
}

export function CheckoutPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const items = useCartStore((s) => s.items);
  const warehouseId = useCartStore((s) => s.warehouseId);
  const clearCart = useCartStore((s) => s.clear);
  const subtotal = useCartStore((s) => s.subtotal());
  const [order, setOrder] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const state = location.state as CheckoutState | null;
  const addressId = state?.addressId;
  const quote = state?.quote;

  useEffect(() => {
    if (!addressId || (items.length === 0 && !order)) {
      navigate('/cart');
    }
  }, [addressId, items.length, order, navigate]);

  const createOrder = async () => {
    if (!addressId) return;
    setCreating(true);
    setError('');
    try {
      const orderRes = await api.post<Order>('/orders', {
        shippingAddressId: addressId,
        warehouseId,
        items: items.map((i) => ({ partId: i.partId, quantity: i.quantity })),
      });
      setOrder(orderRes.data);
      clearCart();
    } catch (err) {
      setError(getErrorMessage(err, t('checkout.orderError')));
    } finally {
      setCreating(false);
    }
  };

  const summaryItems = order?.items?.length
    ? order.items.map((item) => ({
        key: item.id,
        label: `${item.part?.name ?? `#${item.partId}`} × ${item.quantity}`,
        amount: item.lineTotal,
      }))
    : items.map((item) => ({
        key: item.partId,
        label: `${item.name} × ${item.quantity}`,
        amount: item.unitPrice * item.quantity,
      }));

  const displaySubtotal = order?.subtotal ?? subtotal;
  const displayShipping = order?.shippingCost ?? quote?.cost;
  const displayTotal = order?.total ?? quote?.total;

  if (items.length === 0 && !order) return null;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('checkout.title')}</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t('checkout.summaryTitle')}>
          <div className="space-y-2 text-sm">
            {summaryItems.map((item) => (
              <div key={item.key} className="flex justify-between">
                <span>{item.label}</span>
                <span>{formatCurrency(item.amount)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-line pt-2">
              <span>{t('common.subtotal')}</span>
              <span>{formatCurrency(displaySubtotal)}</span>
            </div>
            {displayShipping != null && (
              <>
                <div className="flex justify-between">
                  <span>{t('cart.shipping')}</span>
                  <span>{formatCurrency(displayShipping)}</span>
                </div>
                {displayTotal != null && (
                  <div className="flex justify-between font-bold">
                    <span>{t('common.totalLabel')}</span>
                    <span>{formatCurrency(displayTotal)}</span>
                  </div>
                )}
              </>
            )}
          </div>
          {!order && (
            <Button className="mt-4 w-full" onClick={createOrder} loading={creating}>
              {t('checkout.placeOrder')}
            </Button>
          )}
          {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
        </Card>

        {order && (
          <OrderPaymentPanel
            orderId={order.id}
            orderReference={order.reference}
            onComplete={(reference, paymentMethod) => {
              navigate('/orders/confirmed', { state: { reference, paymentMethod } });
            }}
          />
        )}
        {creating && <Spinner />}
      </div>
    </div>
  );
}
