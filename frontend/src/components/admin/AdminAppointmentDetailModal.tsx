import { useState } from 'react';
import { useI18n } from '@/features/i18n';
import { formatDateTime } from '@/lib/format';
import { requiresVehicleInspection } from '@/lib/vehicleInspection';
import { getAppointmentArchiveAction, type KanbanAppointmentStatus } from '@/lib/appointmentWorkflow';
import type { AdminAppointment } from '@/types/api';
import { AppointmentStatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import {
  CompleteAppointmentModal,
  type CompleteAppointmentPayload,
} from './CompleteAppointmentModal';

function appointmentSummary(appointment: AdminAppointment): string {
  const service = appointment.serviceType?.name;
  const when = formatDateTime(appointment.scheduledAt);
  return service ? `${service} — ${when}` : when;
}

interface AdminAppointmentDetailModalProps {
  appointmentId: number | null;
  appointments: AdminAppointment[];
  onClose: () => void;
  onStatusChange: (
    appointmentId: number,
    status: KanbanAppointmentStatus,
    extras?: CompleteAppointmentPayload,
  ) => void;
  statusChanging: boolean;
}

export function AdminAppointmentDetailModal({
  appointmentId,
  appointments,
  onClose,
  onStatusChange,
  statusChanging,
}: AdminAppointmentDetailModalProps) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [completeOpen, setCompleteOpen] = useState(false);
  const open = appointmentId != null;
  const appointment = appointmentId != null ? appointments.find((a) => a.id === appointmentId) : null;
  const archiveAction = appointment != null ? getAppointmentArchiveAction(appointment.status) : null;

  const handleDiscard = async () => {
    if (!appointment || archiveAction !== 'CANCELLED' || appointmentId == null) return;
    const confirmMessage = `${t('admin.markAppointmentDiscardedConfirm')}\n\n${appointmentSummary(appointment)}`;
    if (await confirm({ message: confirmMessage, variant: 'danger' })) {
      onStatusChange(appointmentId, 'CANCELLED');
    }
  };

  const handleCompleteConfirm = (payload: CompleteAppointmentPayload) => {
    if (appointmentId == null) return;
    onStatusChange(appointmentId, 'DONE', payload);
    setCompleteOpen(false);
  };

  return (
    <>
      <Modal
        open={open && !completeOpen}
        onClose={onClose}
        title={t('admin.appointmentDetailTitle')}
        wide
        footer={
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              {t('common.close')}
            </Button>
            {archiveAction === 'CANCELLED' ? (
              <Button variant="danger" onClick={handleDiscard} disabled={statusChanging}>
                {t('admin.markAppointmentDiscarded')}
              </Button>
            ) : null}
            {archiveAction === 'DONE' ? (
              <Button onClick={() => setCompleteOpen(true)} disabled={statusChanging}>
                {t('admin.markAppointmentFinished')}
              </Button>
            ) : null}
          </div>
        }
      >
        {!appointment ? (
          <p className="text-sm text-muted">{t('common.error')}</p>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <AppointmentStatusBadge status={appointment.status} />
              <span className="text-sm text-muted">{formatDateTime(appointment.scheduledAt)}</span>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">{t('admin.appointmentCustomer')}</dt>
                <dd className="font-medium text-fg">{appointment.customerName ?? '—'}</dd>
                {appointment.customerEmail ? (
                  <dd className="text-xs text-muted">{appointment.customerEmail}</dd>
                ) : null}
              </div>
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
              {appointment.notes ? (
                <div className="sm:col-span-2">
                  <dt className="text-muted">{t('appointments.notes')}</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-fg">{appointment.notes}</dd>
                </div>
              ) : null}
            </dl>
            {appointment.completionNote ? (
              <div className="rounded-xl border border-line bg-page p-4">
                <h3 className="mb-2 text-sm font-semibold text-fg">{t('admin.completionNoteLabel')}</h3>
                <p className="whitespace-pre-wrap text-sm text-fg">{appointment.completionNote}</p>
              </div>
            ) : null}
            {appointment.partInspections && appointment.partInspections.length > 0 ? (
              <div className="rounded-xl border border-line bg-page p-4">
                <h3 className="mb-3 text-sm font-semibold text-fg">{t('admin.partInspectionReport')}</h3>
                <ul className="space-y-3 text-sm">
                  {appointment.partInspections.map((item) => (
                    <li key={item.partId} className="border-b border-line pb-3 last:border-0 last:pb-0">
                      <p className="font-medium text-fg">{t(`vehicleParts.${item.partId}`)}</p>
                      {item.condition ? (
                        <p className="text-xs text-muted">
                          {item.condition === 'OK'
                            ? t('admin.partConditionOk')
                            : item.condition === 'ATTENTION'
                              ? t('admin.partConditionAttention')
                              : t('admin.partConditionReplaced')}
                        </p>
                      ) : null}
                      <p className="mt-1 text-muted">{item.note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {appointment.status === 'DONE' &&
            requiresVehicleInspection(appointment.serviceType?.code) &&
            !appointment.partInspections?.length ? (
              <p className="text-xs text-muted">{t('admin.noPartInspectionsRecorded')}</p>
            ) : null}
          </div>
        )}
      </Modal>
      <CompleteAppointmentModal
        appointment={appointment ?? null}
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        onConfirm={handleCompleteConfirm}
        submitting={statusChanging}
      />
    </>
  );
}
