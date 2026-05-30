import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, PackageSearch, Search } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { Category, Paginated, PartListItem } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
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
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get<Category[]>('/categories');
      return res.data;
    },
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['parts', search, categoryId, make, model, year, minPrice, maxPrice, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 20 };
      if (search) params.q = search;
      if (categoryId) params.categoryId = Number(categoryId);
      if (make) params.make = make;
      if (model) params.model = model;
      if (year) params.year = Number(year);
      if (minPrice) params.minPrice = Number(minPrice);
      if (maxPrice) params.maxPrice = Number(maxPrice);
      const res = await api.get<Paginated<PartListItem>>('/parts', { params });
      return res.data;
    },
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setSearch(q);
    setPage(1);
  };

  const resetFilters = () => {
    setQ('');
    setSearch('');
    setCategoryId('');
    setMake('');
    setModel('');
    setYear('');
    setMinPrice('');
    setMaxPrice('');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title={t('catalog.title')} icon={<PackageSearch className="h-6 w-6" />} />

      <Card className="mb-6">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="sm:col-span-2 lg:col-span-4">
              <Input
                label={t('common.search')}
                placeholder={t('catalog.searchPlaceholder')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                icon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                label={t('catalog.category')}
                value={categoryId}
                onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
              >
                <option value="">{t('catalog.allCategories')}</option>
                {categories?.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </Select>
            </div>
            <div className="lg:col-span-2">
              <Input
                label={t('catalog.filterMake')}
                placeholder={t('catalog.filterMakePlaceholder')}
                value={make}
                onChange={(e) => { setMake(e.target.value); setPage(1); }}
              />
            </div>
            <div className="lg:col-span-2">
              <Input
                label={t('catalog.filterModel')}
                placeholder={t('catalog.filterModelPlaceholder')}
                value={model}
                onChange={(e) => { setModel(e.target.value); setPage(1); }}
              />
            </div>
            <div className="lg:col-span-2">
              <Input
                label={t('catalog.filterYear')}
                type="number"
                placeholder="2020"
                value={year}
                onChange={(e) => { setYear(e.target.value); setPage(1); }}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-2">
              <Input
                label={t('catalog.filterMinPrice')}
                type="number"
                step="0.01"
                min="0"
                placeholder="0"
                value={minPrice}
                onChange={(e) => { setMinPrice(e.target.value); setPage(1); }}
              />
            </div>
            <div className="lg:col-span-2">
              <Input
                label={t('catalog.filterMaxPrice')}
                type="number"
                step="0.01"
                min="0"
                placeholder="999"
                value={maxPrice}
                onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-8 lg:justify-end">
              <Button type="submit" className="w-full sm:w-auto">
                <Search className="h-4 w-4" />
                {t('common.search')}
              </Button>
              <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={resetFilters}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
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
