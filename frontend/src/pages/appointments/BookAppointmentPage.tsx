import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useI18n } from '@/features/i18n';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { api, getErrorMessage } from '@/lib/api';
import type { ServiceCenter, ServiceType, Vehicle } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';

interface BookForm {
  serviceCenterId: string;
  serviceTypeId: string;
  vehicleId: string;
  date: string;
  slot: string;
  notes: string;
}

export function BookAppointmentPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<BookForm>({
    defaultValues: {
      serviceCenterId: '',
      serviceTypeId: '',
      vehicleId: '',
      date: '',
      slot: '',
      notes: '',
    },
  });

  const serviceCenterId = watch('serviceCenterId');
  const serviceTypeId = watch('serviceTypeId');
  const date = watch('date');
  const slot = watch('slot');

  const selectRule = { required: t('validation.selectRequired') };

  const { data: centers } = useQuery({
    queryKey: ['service-centers'],
    queryFn: async () => {
      const res = await api.get<ServiceCenter[]>('/service-centers');
      return res.data;
    },
  });

  const { data: types } = useQuery({
    queryKey: ['service-types'],
    queryFn: async () => {
      const res = await api.get<ServiceType[]>('/service-types');
      return res.data;
    },
  });

  const { data: vehicles } = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await api.get<Vehicle[]>('/vehicles');
      return res.data;
    },
  });

  const { data: slots, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', serviceCenterId, date, serviceTypeId],
    queryFn: async () => {
      const res = await api.get<{ slots: string[] }>(
        `/service-centers/${serviceCenterId}/available-slots`,
        { params: { date, serviceTypeId } },
      );
      return res.data.slots;
    },
    enabled: !!serviceCenterId && !!date && !!serviceTypeId,
  });

  const bookMutation = useMutation({
    mutationFn: async (data: BookForm) => {
      const scheduledAt = `${data.date}T${data.slot}:00.000Z`;
      await api.post('/appointments', {
        vehicleId: Number(data.vehicleId),
        serviceCenterId: Number(data.serviceCenterId),
        serviceTypeId: Number(data.serviceTypeId),
        scheduledAt,
        notes: data.notes || undefined,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['appointments'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-appointments'] });
      navigate('/appointments');
    },
    onError: (err) => setError(getErrorMessage(err, t('common.error'))),
  });

  const onSubmit = (data: BookForm) => {
    setError('');
    bookMutation.mutate(data);
  };

  const slotError = fieldError('slot');

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('appointments.bookTitle')}</h1>
      <Card className="max-w-lg">
        <form className="space-y-4" noValidate onSubmit={handleSubmit(onSubmit)}>
          <Select
            label={t('appointments.serviceCenter')}
            error={fieldError('serviceCenterId')}
            {...register('serviceCenterId', selectRule)}
          >
            <option value="">{t('appointments.selectCenter')}</option>
            {centers?.map((c) => (
              <option key={c.id} value={c.id}>{c.name} — {c.city}</option>
            ))}
          </Select>
          <Select
            label={t('appointments.serviceType')}
            error={fieldError('serviceTypeId')}
            {...register('serviceTypeId', selectRule)}
          >
            <option value="">{t('appointments.selectType')}</option>
            {types?.map((st) => (
              <option key={st.id} value={st.id}>{st.name}</option>
            ))}
          </Select>
          <Select
            label={t('appointments.vehicle')}
            error={fieldError('vehicleId')}
            {...register('vehicleId', selectRule)}
          >
            <option value="">{t('appointments.selectVehicle')}</option>
            {vehicles?.map((v) => (
              <option key={v.id} value={v.id}>{v.make} {v.model} ({v.year})</option>
            ))}
          </Select>
          <Input label={t('appointments.date')} type="date" error={fieldError('date')} {...register('date', requiredRule)} />
          <input type="hidden" {...register('slot', requiredRule)} />
          {slotsLoading && <Spinner size="sm" />}
          {slots && (
            <div
              className={clsx(
                'space-y-2 rounded-xl',
                slotError && 'ring-2 ring-red-500/60 p-3 -m-3',
              )}
            >
              <label
                className={clsx(
                  'block text-sm font-medium',
                  slotError ? 'text-red-600 dark:text-red-400' : 'text-fg',
                )}
              >
                {t('appointments.time')}
              </label>
              {slots.length === 0 ? (
                <p className="text-sm text-muted">{t('appointments.noSlots')}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.map((s) => (
                    <Button
                      key={s}
                      type="button"
                      variant={slot === s ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setValue('slot', s, { shouldValidate: true })}
                    >
                      {s}
                    </Button>
                  ))}
                </div>
              )}
              {slotError && <p className="text-sm text-red-600 dark:text-red-400">{slotError}</p>}
            </div>
          )}
          {!slots && slotError && (
            <p className="text-sm text-red-600 dark:text-red-400">{slotError}</p>
          )}
          <Input label={t('appointments.notes')} {...register('notes')} />
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <Button className="w-full" type="submit" loading={isSubmitting || bookMutation.isPending}>
            {t('appointments.book')}
          </Button>
        </form>
      </Card>
    </div>
  );
}
