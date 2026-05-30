import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, ChevronRight, Clock, MapPin, Plus, Wrench } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { Appointment } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { AppointmentStatusBadge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { AppointmentDetailModal } from '@/components/AppointmentDetailModal';

export function MyAppointmentsPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  const { data: appointments, isLoading, isError, refetch } = useQuery({
    queryKey: ['appointments'],
    queryFn: async () => {
      const res = await api.get<Appointment[]>('/appointments');
      return res.data;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/appointments/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });

  if (isLoading) return <Spinner />;
  if (isError) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  return (
    <div>
      <PageHeader
        title={t('appointments.myTitle')}
        icon={<Calendar className="h-6 w-6" />}
        actions={
          <Link to="/appointments/book">
            <Button>
              <Plus className="h-4 w-4" />
              {t('appointments.book')}
            </Button>
          </Link>
        }
      />
      {!appointments || appointments.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-6 w-6" />}
          title={t('appointments.empty')}
          actionLabel={t('appointments.book')}
          onAction={() => navigate('/appointments/book')}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {appointments.map((appt) => {
            const isFinished = appt.status === 'DONE';
            return (
              <Card
                key={appt.id}
                className={isFinished ? 'cursor-pointer transition-shadow hover:shadow-md' : undefined}
                onClick={isFinished ? () => setSelectedAppointment(appt) : undefined}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-brand-600" />
                      <p className="font-medium text-fg">{appt.serviceType?.name ?? '—'}</p>
                    </div>
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <MapPin className="h-4 w-4 text-faint" />
                      {appt.serviceCenter?.name}
                    </p>
                    <p className="flex items-center gap-2 text-sm text-fg">
                      <Clock className="h-4 w-4 text-faint" />
                      {formatDateTime(appt.scheduledAt)}
                    </p>
                    <AppointmentStatusBadge status={appt.status} />
                  </div>
                  {appt.status === 'BOOKED' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                      loading={cancelMutation.isPending}
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (await confirm({ message: t('appointments.cancelConfirm'), variant: 'danger' })) {
                          cancelMutation.mutate(appt.id);
                        }
                      }}
                    >
                      {t('appointments.cancel')}
                    </Button>
                  )}
                  {isFinished && (
                    <span className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand-600">
                      {t('appointments.viewReport')}
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <AppointmentDetailModal
        appointment={selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
      />
    </div>
  );
}
