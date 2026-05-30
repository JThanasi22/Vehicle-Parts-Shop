import { useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import type { Address } from '@/types/api';
import { AddressMapPicker, type GeocodedAddress } from '@/components/AddressMapPicker';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface AddressForm {
  label: string;
  line1: string;
  line2: string;
  city: string;
  postalCode: string;
  country: string;
  latitude: string;
  longitude: string;
}

export function AddressesPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [coordsError, setCoordsError] = useState('');

  const { data: addresses, isLoading, isError, refetch } = useQuery({
    queryKey: ['addresses'],
    queryFn: async () => {
      const res = await api.get<Address[]>('/addresses');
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
  } = useValidatedForm<AddressForm>();

  const latitude = watch('latitude');
  const longitude = watch('longitude');
  const mapValue =
    latitude && longitude
      ? { latitude: Number(latitude), longitude: Number(longitude) }
      : null;

  const saveMutation = useMutation({
    mutationFn: async (data: AddressForm) => {
      const payload = {
        label: data.label || null,
        line1: data.line1,
        line2: data.line2 || null,
        city: data.city,
        postalCode: data.postalCode,
        countryCode: data.country,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
      };
      if (editing) {
        const res = await api.patch<Address>(`/addresses/${editing.id}`, payload);
        return res.data;
      }
      const res = await api.post<Address>('/addresses', payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setModalOpen(false);
      setEditing(null);
      setCoordsError('');
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/addresses/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['addresses'] });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setCoordsError('');
    reset({ country: 'AL' });
    setModalOpen(true);
  };

  const openEdit = (addr: Address) => {
    setEditing(addr);
    setCoordsError('');
    reset({
      label: addr.label ?? '',
      line1: addr.line1,
      line2: addr.line2 ?? '',
      city: addr.city,
      postalCode: addr.postalCode,
      country: addr.countryCode,
      latitude: addr.latitude?.toString() ?? '',
      longitude: addr.longitude?.toString() ?? '',
    });
    setModalOpen(true);
  };

  const handleMapChange = (result: GeocodedAddress) => {
    setCoordsError('');
    setValue('latitude', result.latitude.toString(), { shouldValidate: true });
    setValue('longitude', result.longitude.toString(), { shouldValidate: true });
    if (result.line1) setValue('line1', result.line1);
    if (result.city) setValue('city', result.city);
    if (result.postalCode) setValue('postalCode', result.postalCode);
    if (result.country) setValue('country', result.country);
  };

  const onSubmit = (data: AddressForm) => {
    if (!data.latitude || !data.longitude) {
      setCoordsError(t('account.mapCoordsRequired'));
      return;
    }
    saveMutation.mutate(data);
  };

  if (isLoading) return <Spinner />;
  if (isError) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  return (
    <div>
      <PageHeader
        title={t('account.addressesTitle')}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('account.addAddress')}
          </Button>
        }
      />
      {addresses && addresses.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title={t('account.noAddresses')}
          actionLabel={t('account.addAddress')}
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses?.map((addr) => (
            <Card key={addr.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div className="text-sm">
                    {addr.label && <p className="font-medium text-fg">{addr.label}</p>}
                    <p className="text-fg">{addr.line1}</p>
                    {addr.line2 && <p className="text-fg">{addr.line2}</p>}
                    <p className="text-muted">{addr.city}, {addr.postalCode}, {addr.countryCode}</p>
                    {addr.isDefault && (
                      <Badge variant="brand" className="mt-2">{t('account.defaultAddress')}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="sm" aria-label={t('common.edit')} onClick={() => openEdit(addr)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('common.delete')}
                    className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    onClick={async () => {
                      if (await confirm({ message: t('account.deleteConfirm'), variant: 'danger' }))
                        deleteMutation.mutate(addr.id);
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
        wide
        onClose={() => setModalOpen(false)}
        title={editing ? t('account.editAddress') : t('account.addAddress')}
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
          <div className={coordsError ? 'rounded-2xl ring-2 ring-red-500/60' : undefined}>
            <AddressMapPicker key={editing?.id ?? 'new'} value={mapValue} onChange={handleMapChange} />
          </div>
          {coordsError && <p className="text-sm text-red-600 dark:text-red-400">{coordsError}</p>}
          <div>
            <h3 className="mb-4 text-sm font-semibold text-fg">{t('account.addressDetailsSection')}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input label={t('account.label')} placeholder={t('account.labelPlaceholder')} {...register('label')} />
              </div>
              <div className="sm:col-span-2">
                <Input label={t('account.line1')} error={fieldError('line1')} {...register('line1', requiredRule)} />
              </div>
              <div className="sm:col-span-2">
                <Input label={t('account.line2')} {...register('line2')} />
              </div>
              <Input label={t('account.city')} error={fieldError('city')} {...register('city', requiredRule)} />
              <Input
                label={t('account.postalCode')}
                error={fieldError('postalCode')}
                {...register('postalCode', requiredRule)}
              />
              <div className="sm:col-span-2">
                <Input label={t('account.country')} error={fieldError('country')} {...register('country', requiredRule)} />
              </div>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
