import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Warehouse as WarehouseIcon } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { matchesSearch } from '@/lib/tableFilters';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';

interface InventoryItem {
  partId: number;
  sku: string | null;
  name: string | null;
  quantity: number;
  minQty: number;
}

interface WarehouseStock {
  warehouse: { id: number; code: string; name: string };
  items: InventoryItem[];
}

type StockLevel = 'critical' | 'mid' | 'ok';

// Stock health measured against the configured minimum, which is the baseline
// (the empty point of the bar) — not 0. The bar runs from minQty (0%) up to
// 2× minQty (100%): at or below the minimum is critical (you've hit the reorder
// point), within one minimum above it is mid, and at/above double the minimum
// it is full and healthy.
function stockHealth(quantity: number, minQty: number): { level: StockLevel; pct: number } {
  const min = minQty > 0 ? minQty : 1;
  const headroom = quantity - min; // stock above the safety minimum
  const pct = Math.max(0, Math.min(100, Math.round((headroom / min) * 100)));
  let level: StockLevel;
  if (quantity <= min) level = 'critical';
  else if (quantity < min * 2) level = 'mid';
  else level = 'ok';
  return { level, pct };
}

const LEVEL_STYLES: Record<StockLevel, { bar: string; badge: string; dot: string }> = {
  critical: {
    bar: 'bg-red-500',
    badge: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
    dot: 'bg-red-500',
  },
  mid: {
    bar: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  ok: {
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
};

export function AdminInventoryPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ warehouseId: number; item: InventoryItem } | null>(null);
  const [qty, setQty] = useState('');
  const [qtyError, setQtyError] = useState('');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-inventory-overview'],
    queryFn: async () => {
      const res = await api.get<WarehouseStock[]>('/admin/inventory/overview');
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      await api.patch(`/admin/inventory/${editing.warehouseId}/${editing.item.partId}`, {
        quantity: Number(qty),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      setEditing(null);
      setQtyError('');
    },
  });

  const handleSave = () => {
    if (qty.trim() === '' || Number.isNaN(Number(qty)) || Number(qty) < 0) {
      setQtyError(t('validation.invalidNumber'));
      return;
    }
    setQtyError('');
    saveMutation.mutate();
  };

  const filteredWarehouses = useMemo(() => {
    const needle = search.trim();
    return (data ?? [])
      .map(({ warehouse, items }) => ({
        warehouse,
        items: items.filter((item) => {
          const { level } = stockHealth(item.quantity, item.minQty);
          if (stockFilter && level !== stockFilter) return false;
          return matchesSearch(needle, item.name, item.sku);
        }),
      }))
      .filter(({ items }) => items.length > 0 || !needle);
  }, [data, search, stockFilter]);

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t('admin.inventory')}</h1>
        <div className="flex items-center gap-4 text-xs text-muted">
          {(['critical', 'mid', 'ok'] as StockLevel[]).map((level) => (
            <span key={level} className="flex items-center gap-1.5">
              <span className={clsx('h-2.5 w-2.5 rounded-full', LEVEL_STYLES[level].dot)} />
              {t(
                level === 'critical'
                  ? 'admin.stockCritical'
                  : level === 'mid'
                    ? 'admin.stockMid'
                    : 'admin.stockOk',
              )}
            </span>
          ))}
        </div>
      </div>

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('admin.inventorySearchPlaceholder')}
        hasFilters={Boolean(search.trim() || stockFilter)}
        onReset={() => { setSearch(''); setStockFilter(''); }}
      >
        <div className="lg:col-span-4">
          <Select
            label={t('common.status')}
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
          >
            <option value="">{t('admin.allStatuses')}</option>
            <option value="critical">{t('admin.stockCritical')}</option>
            <option value="mid">{t('admin.stockMid')}</option>
            <option value="ok">{t('admin.stockOk')}</option>
          </Select>
        </div>
      </TableToolbar>

      {filteredWarehouses.length === 0 ? (
        <EmptyState
          icon={<WarehouseIcon className="h-6 w-6" />}
          title={search.trim() || stockFilter ? t('catalog.noResults') : t('admin.noWarehousesYet')}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {filteredWarehouses.map(({ warehouse, items }) => (
            <Card
              key={warehouse.id}
              title={warehouse.name}
              subtitle={`${warehouse.code} · ${items.length} ${t('admin.stockProducts')}`}
              icon={<WarehouseIcon className="h-4 w-4" />}
              bodyClassName="p-0"
            >
              {items.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-muted">{t('admin.noStockItems')}</p>
              ) : (
                <ul className="max-h-[30rem] overflow-y-auto">
                  {items.map((item) => {
                    const { level, pct } = stockHealth(item.quantity, item.minQty);
                    const styles = LEVEL_STYLES[level];
                    const isCritical = level === 'critical';
                    return (
                      <li
                        key={item.partId}
                        className={clsx(
                          isCritical
                            ? 'relative z-10 m-2 overflow-hidden rounded-2xl border-4 animate-pulse-critical'
                            : 'border-b border-line last:border-b-0',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditing({ warehouseId: warehouse.id, item });
                            setQty(String(item.quantity));
                            setQtyError('');
                          }}
                          className="flex w-full items-center gap-3 px-6 py-3 text-left transition-colors hover:bg-page"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="relative flex h-2 w-2 shrink-0">
                                {isCritical ? (
                                  <span className={clsx('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75', styles.dot)} />
                                ) : null}
                                <span className={clsx('relative inline-flex h-2 w-2 rounded-full', styles.dot)} />
                              </span>
                              <p className="truncate text-sm font-medium text-fg">
                                {item.name ?? `#${item.partId}`}
                              </p>
                            </div>
                            {item.sku ? (
                              <p className="mt-0.5 truncate pl-4 font-mono text-xs text-muted">{item.sku}</p>
                            ) : null}
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                              <div
                                className={clsx('h-full rounded-full', styles.bar)}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <span
                              className={clsx(
                                'inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums',
                                styles.badge,
                              )}
                            >
                              {item.quantity}
                            </span>
                            <p className="mt-1 text-[11px] text-faint">
                              {t('admin.minQty')}: {item.minQty}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={t('admin.editInventory')}
        footer={
          <Button loading={saveMutation.isPending} onClick={handleSave}>
            {t('common.save')}
          </Button>
        }
      >
        {editing && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              {editing.item.sku ? `${editing.item.sku} — ` : ''}
              {editing.item.name}
            </p>
            <Input
              label={t('admin.quantity')}
              type="number"
              min={0}
              value={qty}
              error={qtyError}
              onChange={(e) => {
                setQty(e.target.value);
                if (qtyError) setQtyError('');
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
