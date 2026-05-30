import { useMemo, useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import type { Category } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { filterTableRows } from '@/lib/tableFilters';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface CategoryForm {
  name: string;
}

interface CategoryManageModalProps {
  open: boolean;
  onClose: () => void;
  onSelectCategory?: (categoryId: number) => void;
}

export function CategoryManageModal({ open, onClose, onSelectCategory }: CategoryManageModalProps) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const { data: categories, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await api.get<Category[]>('/admin/categories');
      return res.data;
    },
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<CategoryForm>();

  const saveMutation = useMutation({
    mutationFn: async (form: CategoryForm) => {
      if (editing) {
        const res = await api.patch<Category>(`/admin/categories/${editing.id}`, { name: form.name });
        return res.data;
      }
      const res = await api.post<Category>('/admin/categories', { name: form.name });
      return res.data;
    },
    onSuccess: (category) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-parts'] });
      setFormOpen(false);
      setEditing(null);
      reset();
      setError('');
      onSelectCategory?.(category.id);
    },
    onError: (err) => setError(getErrorMessage(err, t('admin.categorySaveFailed'))),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/categories/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-parts'] });
    },
    onError: (err) => setError(getErrorMessage(err, t('admin.categoryDeleteFailed'))),
  });

  const openCreate = () => {
    setEditing(null);
    setError('');
    reset({ name: '' });
    setFormOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setError('');
    reset({ name: category.name });
    setFormOpen(true);
  };

  const filteredCategories = useMemo(
    () =>
      filterTableRows(categories ?? [], search, [
        (c) => c.name,
        (c) => c.slug,
      ]),
    [categories, search],
  );

  const handleClose = () => {
    setFormOpen(false);
    setEditing(null);
    setError('');
    setSearch('');
    onClose();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={handleClose}
        title={t('admin.manageCategories')}
        footer={<Button variant="secondary" onClick={handleClose}>{t('common.close')}</Button>}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <p className="text-sm text-muted">{t('admin.manageCategoriesHint')}</p>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('admin.createCategory')}
          </Button>
        </div>
        {error && <p className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <TableToolbar
          embedded
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('admin.categoriesSearchPlaceholder')}
          hasFilters={Boolean(search.trim())}
          onReset={() => setSearch('')}
        />
        {isLoading ? (
          <Spinner />
        ) : filteredCategories.length === 0 ? (
          <EmptyState title={t('catalog.noResults')} />
        ) : (
          <Table<Category>
            keyField="id"
            data={filteredCategories}
            columns={[
              { key: 'name', header: t('admin.name') },
              { key: 'slug', header: t('admin.categorySlug') },
              {
                key: 'actions',
                header: t('common.actions'),
                render: (row) => (
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        if (await confirm({ message: t('admin.categoryDeleteConfirm'), variant: 'danger' })) {
                          deleteMutation.mutate(row.id);
                        }
                      }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Modal>
      <Modal
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        title={editing ? t('admin.editCategory') : t('admin.createCategory')}
        footer={
          <Button
            loading={isSubmitting || saveMutation.isPending}
            onClick={handleSubmit((d) => saveMutation.mutate(d))}
          >
            {t('common.save')}
          </Button>
        }
      >
        <form className="space-y-3">
          <Input
            label={t('admin.categoryName')}
            error={fieldError('name')}
            {...register('name', requiredRule)}
          />
        </form>
      </Modal>
    </>
  );
}
