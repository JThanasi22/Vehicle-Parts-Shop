import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { useCartStore } from '@/features/cart/store';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { Address, ShippingQuote } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { PageHeader } from '@/components/ui/PageHeader';

export function CartPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const items = useCartStore((s) => s.items);
  const warehouseId = useCartStore((s) => s.warehouseId);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const subtotal = useCartStore((s) => s.subtotal());
  const [addressId, setAddressId] = useState<number | null>(null);
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');

  const { data: addresses, isLoading: addressesLoading } = useQuery({
    queryKey: ['addresses'],
    queryFn: async () => {
      const res = await api.get<Address[]>('/addresses');
      return res.data;
    },
  });

  useEffect(() => {
    if (addresses?.length && !addressId) {
      const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0];
      setAddressId(defaultAddr.id);
    }
  }, [addresses, addressId]);

  useEffect(() => {
    if (!addressId || items.length === 0) {
      setQuote(null);
      return;
    }

    const fetchQuote = async () => {
      setQuoteLoading(true);
      setQuoteError('');
      try {
        const res = await api.post<ShippingQuote>('/shipping/quote', {
          addressId,
          warehouseId,
          items: items.map((i) => ({ partId: i.partId, quantity: i.quantity })),
        });
        setQuote(res.data);
      } catch {
        setQuoteError(t('cart.quoteError'));
        setQuote(null);
      } finally {
        setQuoteLoading(false);
      }
    };

    void fetchQuote();
  }, [addressId, items, warehouseId, t]);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart className="h-6 w-6" />}
        title={t('cart.empty')}
        actionLabel={t('cart.emptyCta')}
        onAction={() => navigate('/catalog')}
      />
    );
  }

  return (
    <div>
      <PageHeader title={t('cart.title')} icon={<ShoppingCart className="h-6 w-6" />} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <Card key={item.partId}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-muted">{item.sku}</p>
                  <p className="font-medium text-fg">{item.name}</p>
                  <p className="font-semibold text-brand-600">{formatCurrency(item.unitPrice)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-lg border border-line">
                    <button
                      type="button"
                      aria-label="-"
                      className="flex h-8 w-8 items-center justify-center text-muted hover:text-fg"
                      onClick={() => updateQuantity(item.partId, item.quantity - 1)}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium text-fg">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="+"
                      className="flex h-8 w-8 items-center justify-center text-muted hover:text-fg"
                      onClick={() => updateQuantity(item.partId, item.quantity + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('cart.remove')}
                    className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    onClick={() => removeItem(item.partId)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
        <div>
          <Card title={t('checkout.summaryTitle')} className="lg:sticky lg:top-20">
            {addressesLoading ? (
              <Spinner size="sm" />
            ) : addresses && addresses.length > 0 ? (
              <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-fg">{t('cart.selectAddress')}</label>
                <select
                  value={addressId ?? ''}
                  onChange={(e) => setAddressId(Number(e.target.value))}
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-fg focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  {addresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      {addr.line1}, {addr.city}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="mb-4 text-sm text-muted">
                {t('cart.noAddress')}{' '}
                <Link to="/account/addresses" className="text-brand-600 hover:underline">{t('cart.addAddress')}</Link>
              </p>
            )}
            <div className="space-y-2 text-sm text-fg">
              <div className="flex justify-between">
                <span className="text-muted">{t('common.subtotal')}</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {quoteLoading && <p className="text-muted">{t('cart.quoteLoading')}</p>}
              {quoteError && <p className="text-red-600 dark:text-red-400">{quoteError}</p>}
              {quote && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted">{t('cart.shipping')}</span>
                    <span>{formatCurrency(quote.cost)}</span>
                  </div>
                  {quote.discount.amount > 0 && (
                    <div className="flex justify-between text-green-600 dark:text-green-400">
                      <span>{t('cart.discount')} ({quote.discount.percent}%)</span>
                      <span>-{formatCurrency(quote.discount.amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                    <span>{t('common.totalLabel')}</span>
                    <span>{formatCurrency(quote.total)}</span>
                  </div>
                </>
              )}
            </div>
            <Button
              className="mt-4 w-full"
              disabled={!addressId || quoteLoading}
              onClick={() => navigate('/checkout', { state: { addressId, quote } })}
            >
              {t('cart.checkout')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
