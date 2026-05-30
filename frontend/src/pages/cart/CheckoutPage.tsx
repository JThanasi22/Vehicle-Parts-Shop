import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '@/features/i18n';
import { useCartStore } from '@/features/cart/store';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { Order, ShippingQuote } from '@/types/api';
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
  const clearCart = useCartStore((s) => s.clear);
  const subtotal = useCartStore((s) => s.subtotal());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [placedOrderId, setPlacedOrderId] = useState<number | null>(null);
  const orderPlacedRef = useRef(false);

  const state = location.state as CheckoutState | null;
  const addressId = state?.addressId;
  const quote = state?.quote;

  useEffect(() => {
    if (placedOrderId != null || orderPlacedRef.current) return;
    if (!addressId) {
      navigate('/cart', { replace: true });
      return;
    }
    if (items.length === 0 && !creating) {
      navigate('/cart', { replace: true });
    }
  }, [addressId, items.length, creating, placedOrderId, navigate]);

  if (placedOrderId != null) {
    return <Navigate to={`/orders/${placedOrderId}`} replace state={{ fromCheckout: true }} />;
  }

  const createOrder = async () => {
    if (!addressId || items.length === 0 || orderPlacedRef.current) return;
    setCreating(true);
    setError('');
    const lineItems = items.map((i) => ({ partId: i.partId, quantity: i.quantity }));
    try {
      const orderRes = await api.post<Order>('/orders', {
        shippingAddressId: addressId,
        items: lineItems,
      });
      const orderId = orderRes.data?.id;
      if (orderId == null) {
        setError(t('checkout.orderError'));
        setCreating(false);
        return;
      }
      orderPlacedRef.current = true;
      clearCart();
      setPlacedOrderId(orderId);
    } catch (err) {
      setError(getErrorMessage(err, t('checkout.orderError')));
      setCreating(false);
    }
  };

  const summaryItems = items.map((item) => ({
    key: item.partId,
    label: `${item.name} × ${item.quantity}`,
    amount: item.unitPrice * item.quantity,
  }));

  if (items.length === 0 && !creating) return null;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('checkout.title')}</h1>
      <Card title={t('checkout.summaryTitle')} className="max-w-lg">
        <div className="space-y-2 text-sm">
          {summaryItems.map((item) => (
            <div key={item.key} className="flex justify-between">
              <span>{item.label}</span>
              <span>{formatCurrency(item.amount)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-line pt-2">
            <span>{t('common.subtotal')}</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          {quote != null && (
            <>
              <div className="flex justify-between">
                <span>{t('cart.shipping')}</span>
                <span>{formatCurrency(quote.cost)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>{t('common.totalLabel')}</span>
                <span>{formatCurrency(quote.total)}</span>
              </div>
            </>
          )}
        </div>
        <Button className="mt-4 w-full" onClick={createOrder} loading={creating}>
          {t('checkout.placeOrder')}
        </Button>
        {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </Card>
      {creating && (
        <div className="mt-4">
          <Spinner />
        </div>
      )}
    </div>
  );
}
