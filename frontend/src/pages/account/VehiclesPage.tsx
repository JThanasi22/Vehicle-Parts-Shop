import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Car, Pencil, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import type { Vehicle } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';

interface VehicleForm {
  make: string;
  model: string;
  year: string;
  vin: string;
  licensePlate: string;
}

export function VehiclesPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);

  const { data: vehicles, isLoading, isError, refetch } = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await api.get<Vehicle[]>('/vehicles');
      return res.data;
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<VehicleForm>();

  const saveMutation = useMutation({
    mutationFn: async (data: VehicleForm) => {
      const payload = {
        make: data.make,
        model: data.model,
        year: Number(data.year),
        vin: data.vin || null,
        licensePlate: data.licensePlate || null,
      };
      if (editing) {
        const res = await api.patch<Vehicle>(`/vehicles/${editing.id}`, payload);
        return res.data;
      }
      const res = await api.post<Vehicle>('/vehicles', payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      setModalOpen(false);
      setEditing(null);
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/vehicles/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset();
    setModalOpen(true);
  };

  const openEdit = (vehicle: Vehicle) => {
    setEditing(vehicle);
    reset({
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year.toString(),
      vin: vehicle.vin ?? '',
      licensePlate: vehicle.licensePlate ?? '',
    });
    setModalOpen(true);
  };

  if (isLoading) return <Spinner />;
  if (isError) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  return (
    <div>
      <PageHeader
        title={t('account.vehiclesTitle')}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('account.addVehicle')}
          </Button>
        }
      />
      {vehicles && vehicles.length === 0 ? (
        <EmptyState
          icon={<Car className="h-6 w-6" />}
          title={t('account.noVehicles')}
          actionLabel={t('account.addVehicle')}
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {vehicles?.map((vehicle) => (
            <Card key={vehicle.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
                    <Car className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-medium text-fg">{vehicle.make} {vehicle.model}</p>
                    <p className="text-sm text-muted">{vehicle.year}</p>
                    {vehicle.licensePlate && <p className="text-sm text-fg">{vehicle.licensePlate}</p>}
                    {vehicle.vin && <p className="text-xs text-faint">{vehicle.vin}</p>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="sm" aria-label={t('common.edit')} onClick={() => openEdit(vehicle)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('common.delete')}
                    className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    onClick={() => {
                      if (window.confirm(t('account.deleteConfirm'))) deleteMutation.mutate(vehicle.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('account.editVehicle') : t('account.addVehicle')}
        footer={
          <Button loading={isSubmitting || saveMutation.isPending} onClick={handleSubmit((d) => saveMutation.mutate(d))}>
            {t('common.save')}
          </Button>
        }
      >
        <form className="space-y-3">
          <Input label={t('account.make')} {...register('make', { required: true })} />
          <Input label={t('account.model')} {...register('model', { required: true })} />
          <Input label={t('account.year')} type="number" {...register('year', { required: true })} />
          <Input label={t('account.vin')} {...register('vin')} />
          <Input label={t('account.licensePlate')} {...register('licensePlate')} />
        </form>
      </Modal>
    </div>
  );
}
