import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import type { ServiceCenter, ServiceType, Vehicle } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';

export function BookAppointmentPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [serviceCenterId, setServiceCenterId] = useState('');
  const [serviceTypeId, setServiceTypeId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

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
    mutationFn: async () => {
      const scheduledAt = `${date}T${slot}:00.000Z`;
      await api.post('/appointments', {
        vehicleId: Number(vehicleId),
        serviceCenterId: Number(serviceCenterId),
        serviceTypeId: Number(serviceTypeId),
        scheduledAt,
        notes: notes || undefined,
      });
    },
    onSuccess: () => navigate('/appointments'),
    onError: (err) => setError(getErrorMessage(err, t('common.error'))),
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('appointments.bookTitle')}</h1>
      <Card className="max-w-lg">
        <div className="space-y-4">
          <Select
            label={t('appointments.serviceCenter')}
            value={serviceCenterId}
            onChange={(e) => setServiceCenterId(e.target.value)}
            className="w-full"
          >
            <option value="">{t('appointments.selectCenter')}</option>
            {centers?.map((c) => (
              <option key={c.id} value={c.id}>{c.name} — {c.city}</option>
            ))}
          </Select>
          <Select
            label={t('appointments.serviceType')}
            value={serviceTypeId}
            onChange={(e) => setServiceTypeId(e.target.value)}
            className="w-full"
          >
            <option value="">{t('appointments.selectType')}</option>
            {types?.map((st) => (
              <option key={st.id} value={st.id}>{st.name}</option>
            ))}
          </Select>
          <Select
            label={t('appointments.vehicle')}
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="w-full"
          >
            <option value="">{t('appointments.selectVehicle')}</option>
            {vehicles?.map((v) => (
              <option key={v.id} value={v.id}>{v.make} {v.model} ({v.year})</option>
            ))}
          </Select>
          <Input label={t('appointments.date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {slotsLoading && <Spinner size="sm" />}
          {slots && (
            <div>
              <label className="mb-1 block text-sm font-medium">{t('appointments.time')}</label>
              {slots.length === 0 ? (
                <p className="text-sm text-gray-500">{t('appointments.noSlots')}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.map((s) => (
                    <Button
                      key={s}
                      variant={slot === s ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setSlot(s)}
                    >
                      {s}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
          <Input label={t('appointments.notes')} value={notes} onChange={(e) => setNotes(e.target.value)} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button
            className="w-full"
            loading={bookMutation.isPending}
            disabled={!serviceCenterId || !serviceTypeId || !vehicleId || !date || !slot}
            onClick={() => bookMutation.mutate()}
          >
            {t('appointments.book')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
