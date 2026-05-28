import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, PackageSearch, Search } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { Category, Paginated, PartListItem } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export function CatalogPage() {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get<Category[]>('/categories');
      return res.data;
    },
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['parts', search, categoryId, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 20 };
      if (search) params.q = search;
      if (categoryId) params.categoryId = Number(categoryId);
      const res = await api.get<Paginated<PartListItem>>('/parts', { params });
      return res.data;
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(q);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title={t('catalog.title')} icon={<PackageSearch className="h-6 w-6" />} />

      <Card className="mb-6">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-4">
          <div className="min-w-[200px] flex-1">
            <Input
              placeholder={t('catalog.searchPlaceholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              icon={<Search className="h-4 w-4" />}
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
            className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-fg focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          >
            <option value="">{t('catalog.category')}</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
          <Button type="submit">
            <Search className="h-4 w-4" />
            {t('common.search')}
          </Button>
        </form>
      </Card>

      {isLoading && <Spinner />}
      {isError && (
        <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />
      )}
      {!isLoading && !isError && data?.items.length === 0 && (
        <EmptyState icon={<PackageSearch className="h-6 w-6" />} title={t('catalog.noParts')} />
      )}
      {!isLoading && data && data.items.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((part) => (
              <Link key={part.id} to={`/catalog/${part.id}`} className="group">
                <Card hover className="h-full">
                  <div className="flex flex-col gap-2">
                    <span className="font-mono text-xs text-muted">{part.sku}</span>
                    <h3 className="font-semibold text-fg group-hover:text-brand-600">{part.name}</h3>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-lg font-bold text-brand-600">{formatCurrency(part.basePrice)}</span>
                      <Badge variant={part.inStock ? 'success' : 'danger'}>
                        {part.inStock ? t('catalog.inStock') : t('catalog.outOfStock')}
                      </Badge>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <span className="text-sm text-muted">
              {t('common.page')} {data.page} {t('common.of')} {Math.ceil(data.total / data.pageSize)} ({data.total} {t('common.total')})
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={t('common.back')}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="sm" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)} aria-label={t('common.next')}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
