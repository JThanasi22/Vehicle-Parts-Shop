import { useMemo, useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import type { Warehouse } from '@/types/api';
import { AddressMapPicker, type GeocodedAddress } from '@/components/AddressMapPicker';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { filterTableRows } from '@/lib/tableFilters';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface WarehouseForm {
  code: string;
  name: string;
  address: string;
  latitude: string;
  longitude: string;
}

export function AdminWarehousesPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [coordsError, setCoordsError] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const { data: warehouses, isLoading } = useQuery({
    queryKey: ['admin-warehouses'],
    queryFn: async () => {
      const res = await api.get<Warehouse[]>('/admin/warehouses');
      return res.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<WarehouseForm>();

  const latitude = watch('latitude');
  const longitude = watch('longitude');
  const mapValue =
    latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : null;

  const saveMutation = useMutation({
    mutationFn: async (data: WarehouseForm) => {
      const payload = {
        code: data.code,
        name: data.name,
        address: data.address || undefined,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
      };
      if (editing) {
        const res = await api.patch<Warehouse>(`/admin/warehouses/${editing.id}`, payload);
        return res.data;
      }
      const res = await api.post<Warehouse>('/admin/warehouses', payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
      setModalOpen(false);
      setEditing(null);
      setCoordsError('');
      reset();
    },
    onError: (err) => setError(getErrorMessage(err, t('admin.warehouseSaveFailed'))),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/warehouses/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-warehouses'] });
    },
    onError: (err) => setError(getErrorMessage(err, t('admin.warehouseDeleteFailed'))),
  });

  const openCreate = () => {
    setEditing(null);
    setCoordsError('');
    setError('');
    reset({ code: '', name: '', address: '', latitude: '', longitude: '' });
    setModalOpen(true);
  };

  const openEdit = (warehouse: Warehouse) => {
    setEditing(warehouse);
    setCoordsError('');
    setError('');
    reset({
      code: warehouse.code,
      name: warehouse.name,
      address: warehouse.address ?? '',
      latitude: warehouse.latitude?.toString() ?? '',
      longitude: warehouse.longitude?.toString() ?? '',
    });
    setModalOpen(true);
  };

  const handleMapChange = (result: GeocodedAddress) => {
    setCoordsError('');
    setValue('latitude', result.latitude.toString(), { shouldValidate: true });
    setValue('longitude', result.longitude.toString(), { shouldValidate: true });
    const composed = [result.line1, result.city, result.postalCode].filter(Boolean).join(', ');
    if (composed) setValue('address', composed);
  };

  const onSubmit = (data: WarehouseForm) => {
    if (!data.latitude || !data.longitude) {
      setCoordsError(t('account.mapCoordsRequired'));
      return;
    }
    setError('');
    saveMutation.mutate(data);
  };

  const filteredWarehouses = useMemo(
    () =>
      filterTableRows(warehouses ?? [], search, [
        (w) => w.code,
        (w) => w.name,
        (w) => w.address,
      ]),
    [warehouses, search],
  );

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('admin.warehouses')}</h1>
        <Button onClick={openCreate}>{t('admin.createWarehouse')}</Button>
      </div>
      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('admin.warehousesSearchPlaceholder')}
        hasFilters={Boolean(search.trim())}
        onReset={() => setSearch('')}
      />
      {error ? (
        <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200" role="alert">
          {error}
        </p>
      ) : null}
      {filteredWarehouses.length === 0 ? (
        <EmptyState title={t('catalog.noResults')} />
      ) : (
      <Table<Warehouse>
        keyField="id"
        data={filteredWarehouses}
        columns={[
          { key: 'code', header: t('admin.warehouseCode') },
          { key: 'name', header: t('admin.name') },
          { key: 'address', header: t('admin.warehouseAddress'), render: (row) => row.address ?? '—' },
          {
            key: 'operatorCount',
            header: t('admin.warehouseOperators'),
            render: (row) => row.operatorCount,
          },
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
                    if (await confirm({ message: t('admin.warehouseDeleteConfirm'), variant: 'danger' }))
                      deleteMutation.mutate(row.id);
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
      <Modal
        open={modalOpen}
        wide
        onClose={() => setModalOpen(false)}
        title={editing ? t('admin.editWarehouse') : t('admin.createWarehouse')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={isSubmitting || saveMutation.isPending} onClick={handleSubmit(onSubmit)}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form className="space-y-6" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('admin.warehouseCode')} error={fieldError('code')} {...register('code', requiredRule)} />
            <Input label={t('admin.name')} error={fieldError('name')} {...register('name', requiredRule)} />
          </div>
          <div className={coordsError ? 'rounded-2xl ring-2 ring-red-500/60' : undefined}>
            <AddressMapPicker key={editing?.id ?? 'new'} value={mapValue} onChange={handleMapChange} />
          </div>
          {coordsError && <p className="text-sm text-red-600 dark:text-red-400">{coordsError}</p>}
          <Input label={t('admin.warehouseAddress')} {...register('address')} />
        </form>
      </Modal>
    </div>
  );
}
