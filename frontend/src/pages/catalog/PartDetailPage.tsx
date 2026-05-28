import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, Package, ShoppingCart } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { useCartStore } from '@/features/cart/store';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { PartDetail } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';

export function PartDetailPage() {
  const { t } = useI18n();
  const { id } = useParams<{ id: string }>();
  const addItem = useCartStore((s) => s.addItem);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const { data: part, isLoading, isError, refetch } = useQuery({
    queryKey: ['part', id],
    queryFn: async () => {
      const res = await api.get<PartDetail>(`/parts/${id}`);
      return res.data;
    },
    enabled: !!id,
  });

  const handleAddToCart = () => {
    if (!part) return;
    addItem(
      { partId: part.id, sku: part.sku, name: part.name, unitPrice: part.basePrice },
      quantity,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  if (isLoading) return <Spinner />;
  if (isError || !part) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/catalog" className="mb-4 inline-flex items-center gap-1 text-sm text-brand-600 hover:underline">
        <ChevronLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card bodyClassName="p-0">
          <div className="flex aspect-square items-center justify-center rounded-2xl bg-page text-faint">
            <Package className="h-24 w-24" strokeWidth={1} />
          </div>
        </Card>

        <Card>
          <div className="space-y-5">
            <div>
              <span className="font-mono text-sm text-muted">{t('catalog.sku')}: {part.sku}</span>
              <h1 className="mt-1 text-2xl font-bold text-fg">{part.name}</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-3xl font-bold text-brand-600">{formatCurrency(part.basePrice)}</span>
              <Badge variant={part.inStock ? 'success' : 'danger'}>
                {part.inStock ? t('catalog.inStock') : t('catalog.outOfStock')} ({part.totalQty})
              </Badge>
            </div>
            {part.description && (
              <div>
                <h2 className="font-semibold text-fg">{t('catalog.description')}</h2>
                <p className="mt-1 text-muted">{part.description}</p>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {part.brand && (
                <div className="rounded-lg bg-page px-3 py-2">
                  <span className="text-xs text-muted">{t('catalog.brand')}</span>
                  <p className="font-medium text-fg">{part.brand}</p>
                </div>
              )}
              {part.weightKg != null && (
                <div className="rounded-lg bg-page px-3 py-2">
                  <span className="text-xs text-muted">{t('catalog.weight')}</span>
                  <p className="font-medium text-fg">{part.weightKg} kg</p>
                </div>
              )}
            </div>
            {part.compatibility.length > 0 && (
              <div>
                <h2 className="mb-2 font-semibold text-fg">{t('catalog.compatibility')}</h2>
                <ul className="space-y-1 text-sm text-muted">
                  {part.compatibility.map((c) => (
                    <li key={`${c.make}-${c.model}-${c.yearFrom}`} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-green-600" />
                      {c.make} {c.model} {c.yearFrom ?? ''}{c.yearTo ? `–${c.yearTo}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap items-end gap-4 border-t border-line pt-5">
              <div className="w-24">
                <Input
                  label={t('common.quantity')}
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                />
              </div>
              <Button onClick={handleAddToCart} disabled={!part.inStock}>
                {added ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
                {added ? t('catalog.addedToCart') : t('catalog.addToCart')}
              </Button>
              <Link to="/cart">
                <Button variant="secondary">{t('nav.cart')}</Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
