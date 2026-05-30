import { useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { AdminPart, Category, Paginated } from '@/types/api';
import { CategoryManageModal } from '@/components/admin/CategoryManageModal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';

interface PartForm {
  sku: string;
  name: string;
  basePrice: string;
  minQty: string;
  categoryId: string;
  isActive: boolean;
}

export function AdminPartsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPart | null>(null);

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await api.get<Category[]>('/admin/categories');
      return res.data;
    },
  });

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin-parts', page, search, categoryId, statusFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 20 };
      const q = search.trim();
      if (q) params.q = q;
      if (categoryId) params.categoryId = Number(categoryId);
      if (statusFilter === 'active') params.isActive = 'true';
      if (statusFilter === 'inactive') params.isActive = 'false';
      const res = await api.get<Paginated<AdminPart>>('/admin/parts', { params });
      return res.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<PartForm>();

  const saveMutation = useMutation({
    mutationFn: async (form: PartForm) => {
      const payload = {
        sku: form.sku,
        name: form.name,
        basePrice: Number(form.basePrice),
        minQty: Number(form.minQty),
        categoryId: Number(form.categoryId),
        isActive: form.isActive,
      };
      if (editing) {
        const res = await api.patch<AdminPart>(`/admin/parts/${editing.id}`, payload);
        return res.data;
      }
      const res = await api.post<AdminPart>('/admin/parts', payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-parts'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      setModalOpen(false);
      setEditing(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/parts/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-parts'] });
    },
  });

  const resetFilters = () => {
    setSearch('');
    setCategoryId('');
    setStatusFilter('');
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    reset({ isActive: true, minQty: '5', categoryId: categories?.[0]?.id.toString() ?? '' });
    setModalOpen(true);
  };

  const openEdit = (part: AdminPart) => {
    setEditing(part);
    reset({
      sku: part.sku,
      name: part.name,
      basePrice: part.basePrice.toString(),
      minQty: part.minQty.toString(),
      categoryId: part.categoryId.toString(),
      isActive: part.isActive,
    });
    setModalOpen(true);
  };

  const hasFilters = Boolean(search || categoryId || statusFilter);
  const items = data?.items ?? [];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t('admin.parts')}</h1>
        <Button onClick={openCreate}>{t('admin.createPart')}</Button>
      </div>

      <TableToolbar
        search={search}
        onSearchChange={(value) => { setSearch(value); setPage(1); }}
        searchPlaceholder={t('admin.partsSearchPlaceholder')}
        hasFilters={hasFilters}
        onReset={resetFilters}
      >
        <div className="lg:col-span-3">
          <Select
            label={t('admin.category')}
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
          >
            <option value="">{t('catalog.allCategories')}</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </Select>
        </div>
        <div className="lg:col-span-4">
          <Select
            label={t('admin.isActive')}
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <option value="">{t('admin.allStatuses')}</option>
            <option value="active">{t('admin.active')}</option>
            <option value="inactive">{t('admin.inactive')}</option>
          </Select>
        </div>
      </TableToolbar>

      {isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState title={t('catalog.noResults')} />
      ) : (
        <div className={isFetching ? 'opacity-60 transition-opacity' : undefined}>
          <Table<AdminPart>
            keyField="id"
            data={items}
            columns={[
              { key: 'sku', header: t('admin.sku') },
              { key: 'name', header: t('admin.name') },
              {
                key: 'categoryName',
                header: t('admin.category'),
                render: (row) => row.categoryName ?? '—',
              },
              { key: 'basePrice', header: t('admin.basePrice'), render: (row) => formatCurrency(row.basePrice) },
              { key: 'minQty', header: t('admin.minQty') },
              { key: 'isActive', header: t('admin.isActive'), render: (row) => row.isActive ? t('admin.active') : t('admin.inactive') },
              { key: 'actions', header: t('common.actions'), render: (row) => (
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>{t('common.edit')}</Button>
                  <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate(row.id)}>{t('common.delete')}</Button>
                </div>
              )},
            ]}
          />
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-sm text-muted">
              {data ? `${items.length} / ${data.total}` : null}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Button>
              <Button variant="secondary" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(page + 1)}>→</Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('admin.editPart') : t('admin.createPart')}
        footer={
          <Button loading={isSubmitting || saveMutation.isPending} onClick={handleSubmit((d) => saveMutation.mutate(d))}>
            {t('common.save')}
          </Button>
        }
      >
        <form className="space-y-3">
          <Input label={t('admin.sku')} error={fieldError('sku')} {...register('sku', requiredRule)} />
          <Input label={t('admin.name')} error={fieldError('name')} {...register('name', requiredRule)} />
          <Input label={t('admin.basePrice')} type="number" step="0.01" error={fieldError('basePrice')} {...register('basePrice', requiredRule)} />
          <div>
            <Input
              label={t('admin.minQty')}
              type="number"
              min={0}
              step={1}
              error={fieldError('minQty')}
              {...register('minQty', {
                ...requiredRule,
                min: { value: 0, message: t('validation.invalidNumber') },
              })}
            />
            <p className="mt-1 text-xs text-muted">{t('admin.minQtyHint')}</p>
          </div>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Select
                label={t('admin.category')}
                error={fieldError('categoryId')}
                {...register('categoryId', requiredRule)}
              >
                {categories?.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </Select>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="mb-0 shrink-0"
              aria-label={t('admin.manageCategories')}
              onClick={() => setCategoriesModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('isActive')} />
            {t('admin.isActive')}
          </label>
        </form>
      </Modal>
      <CategoryManageModal
        open={categoriesModalOpen}
        onClose={() => setCategoriesModalOpen(false)}
        onSelectCategory={(id) => setValue('categoryId', id.toString(), { shouldValidate: true })}
      />
    </div>
  );
}
