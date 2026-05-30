import { useI18n } from '@/features/i18n';
import { formatDateTime } from '@/lib/format';
import type { Appointment } from '@/types/api';
import { AppointmentStatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { VehicleInspectionResult } from '@/components/VehicleInspectionResult';

interface AppointmentDetailModalProps {
  appointment: Appointment | null;
  onClose: () => void;
}

export function AppointmentDetailModal({ appointment, onClose }: AppointmentDetailModalProps) {
  const { t } = useI18n();
  const inspections = appointment?.partInspections ?? [];

  return (
    <Modal
      open={appointment != null}
      onClose={onClose}
      title={t('appointments.detailTitle')}
      wide
      footer={
        <div className="flex w-full justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
        </div>
      }
    >
      {!appointment ? null : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <AppointmentStatusBadge status={appointment.status} />
            <span className="text-sm text-muted">{formatDateTime(appointment.scheduledAt)}</span>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t('appointments.serviceType')}</dt>
              <dd className="font-medium text-fg">{appointment.serviceType?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('appointments.serviceCenter')}</dt>
              <dd className="font-medium text-fg">{appointment.serviceCenter?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('appointments.vehicle')}</dt>
              <dd className="font-medium text-fg">
                {appointment.vehicle
                  ? `${appointment.vehicle.make} ${appointment.vehicle.model} (${appointment.vehicle.year})`
                  : '—'}
              </dd>
            </div>
          </dl>
          {appointment.completionNote ? (
            <div className="rounded-xl border border-line bg-page p-4">
              <h3 className="mb-2 text-sm font-semibold text-fg">{t('appointments.serviceSummary')}</h3>
              <p className="whitespace-pre-wrap text-sm text-fg">{appointment.completionNote}</p>
            </div>
          ) : null}
          {inspections.length > 0 ? (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-fg">{t('appointments.inspectionReport')}</h3>
              <VehicleInspectionResult inspections={inspections} />
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
