import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { AdminPart, Paginated } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';

interface PartForm {
  sku: string;
  name: string;
  basePrice: string;
  categoryId: string;
  isActive: boolean;
}

export function AdminPartsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPart | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-parts', page],
    queryFn: async () => {
      const res = await api.get<Paginated<AdminPart>>('/admin/parts', { params: { page, pageSize: 20 } });
      return res.data;
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<PartForm>();

  const saveMutation = useMutation({
    mutationFn: async (form: PartForm) => {
      const payload = {
        sku: form.sku,
        name: form.name,
        basePrice: Number(form.basePrice),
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

  const openCreate = () => {
    setEditing(null);
    reset({ isActive: true });
    setModalOpen(true);
  };

  const openEdit = (part: AdminPart) => {
    setEditing(part);
    reset({
      sku: part.sku,
      name: part.name,
      basePrice: part.basePrice.toString(),
      categoryId: part.categoryId.toString(),
      isActive: part.isActive,
    });
    setModalOpen(true);
  };

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('admin.parts')}</h1>
        <Button onClick={openCreate}>{t('admin.createPart')}</Button>
      </div>
      <Table<AdminPart>
        keyField="id"
        data={data?.items ?? []}
        columns={[
          { key: 'sku', header: t('admin.sku') },
          { key: 'name', header: t('admin.name') },
          { key: 'basePrice', header: t('admin.basePrice'), render: (row) => formatCurrency(row.basePrice) },
          { key: 'isActive', header: t('admin.isActive'), render: (row) => row.isActive ? t('admin.active') : t('admin.inactive') },
          { key: 'actions', header: t('common.actions'), render: (row) => (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>{t('common.edit')}</Button>
              <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate(row.id)}>{t('common.delete')}</Button>
            </div>
          )},
        ]}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Button>
        <Button variant="secondary" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(page + 1)}>→</Button>
      </div>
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
          <Input label={t('admin.sku')} {...register('sku', { required: true })} />
          <Input label={t('admin.name')} {...register('name', { required: true })} />
          <Input label={t('admin.basePrice')} type="number" step="0.01" {...register('basePrice', { required: true })} />
          <Input label={t('admin.categoryId')} type="number" {...register('categoryId', { required: true })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('isActive')} />
            {t('admin.isActive')}
          </label>
        </form>
      </Modal>
    </div>
  );
}
