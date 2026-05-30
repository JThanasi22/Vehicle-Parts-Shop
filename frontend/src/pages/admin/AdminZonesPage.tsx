import { useMemo, useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import type { ShippingZone } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { filterTableRows } from '@/lib/tableFilters';

interface ZoneForm {
  name: string;
  baseFee: string;
  perKmFee: string;
  maxKm: string;
}

export function AdminZonesPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShippingZone | null>(null);
  const [search, setSearch] = useState('');

  const { data: zones, isLoading } = useQuery({
    queryKey: ['admin-zones'],
    queryFn: async () => {
      const res = await api.get<ShippingZone[]>('/admin/shipping-zones');
      return res.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<ZoneForm>();

  const saveMutation = useMutation({
    mutationFn: async (form: ZoneForm) => {
      const payload = {
        name: form.name,
        baseFee: Number(form.baseFee),
        perKmFee: Number(form.perKmFee),
        maxKm: form.maxKm ? Number(form.maxKm) : null,
      };
      if (editing) {
        const res = await api.patch<ShippingZone>(`/admin/shipping-zones/${editing.id}`, payload);
        return res.data;
      }
      const res = await api.post<ShippingZone>('/admin/shipping-zones', payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-zones'] });
      setModalOpen(false);
      setEditing(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/shipping-zones/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-zones'] });
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset();
    setModalOpen(true);
  };

  const openEdit = (zone: ShippingZone) => {
    setEditing(zone);
    reset({
      name: zone.name,
      baseFee: zone.baseFee.toString(),
      perKmFee: zone.perKmFee.toString(),
      maxKm: zone.maxKm?.toString() ?? '',
    });
    setModalOpen(true);
  };

  const filteredZones = useMemo(
    () => filterTableRows(zones ?? [], search, [(z) => z.name]),
    [zones, search],
  );

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('admin.zones')}</h1>
        <Button onClick={openCreate}>{t('admin.createZone')}</Button>
      </div>
      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('admin.zonesSearchPlaceholder')}
        hasFilters={Boolean(search.trim())}
        onReset={() => setSearch('')}
      />
      {filteredZones.length === 0 ? (
        <EmptyState title={t('catalog.noResults')} />
      ) : (
      <Table<ShippingZone>
        keyField="id"
        data={filteredZones}
        columns={[
          { key: 'name', header: t('admin.name') },
          { key: 'baseFee', header: t('admin.baseFee'), render: (row) => formatCurrency(row.baseFee) },
          { key: 'perKmFee', header: t('admin.perKmFee'), render: (row) => formatCurrency(row.perKmFee) },
          { key: 'maxKm', header: t('admin.maxKm'), render: (row) => row.maxKm?.toString() ?? '—' },
          { key: 'actions', header: t('common.actions'), render: (row) => (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>{t('common.edit')}</Button>
              <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate(row.id)}>{t('common.delete')}</Button>
            </div>
          )},
        ]}
      />
      )}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('admin.editZone') : t('admin.createZone')}
        footer={
          <Button loading={isSubmitting || saveMutation.isPending} onClick={handleSubmit((d) => saveMutation.mutate(d))}>
            {t('common.save')}
          </Button>
        }
      >
        <form className="space-y-3">
          <Input label={t('admin.name')} error={fieldError('name')} {...register('name', requiredRule)} />
          <Input label={t('admin.baseFee')} type="number" step="0.01" error={fieldError('baseFee')} {...register('baseFee', requiredRule)} />
          <Input label={t('admin.perKmFee')} type="number" step="0.0001" error={fieldError('perKmFee')} {...register('perKmFee', requiredRule)} />
          <Input label={t('admin.maxKm')} type="number" {...register('maxKm')} />
        </form>
      </Modal>
    </div>
  );
}
