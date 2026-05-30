import { useEffect, useState } from 'react';
import { useI18n } from '@/features/i18n';
import { requiresVehicleInspection, type VehiclePartInspection } from '@/lib/vehicleInspection';
import type { AdminAppointment } from '@/types/api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { VehicleInspectionDiagram } from './VehicleInspectionDiagram';

export interface CompleteAppointmentPayload {
  completionNote: string;
  partInspections?: VehiclePartInspection[];
}

interface CompleteAppointmentModalProps {
  appointment: AdminAppointment | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (payload: CompleteAppointmentPayload) => void;
  submitting: boolean;
}

export function CompleteAppointmentModal({
  appointment,
  open,
  onClose,
  onConfirm,
  submitting,
}: CompleteAppointmentModalProps) {
  const { t } = useI18n();
  const [completionNote, setCompletionNote] = useState('');
  const [partInspections, setPartInspections] = useState<VehiclePartInspection[]>([]);
  const [error, setError] = useState<string | null>(null);

  const showDiagram = requiresVehicleInspection(appointment?.serviceType?.code);

  useEffect(() => {
    if (!open) return;
    setCompletionNote('');
    setPartInspections([]);
    setError(null);
  }, [open, appointment?.id]);

  const handleSubmit = () => {
    const note = completionNote.trim();
    if (!note) {
      setError(t('admin.completionNoteRequired'));
      return;
    }
    setError(null);
    onConfirm({
      completionNote: note,
      partInspections: showDiagram && partInspections.length > 0 ? partInspections : undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('admin.completeAppointmentTitle')}
      wide
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? t('common.loading') : t('admin.markAppointmentFinished')}
          </Button>
        </div>
      }
    >
      {appointment ? (
        <div className="space-y-5">
          <p className="text-sm text-muted">{t('admin.completeAppointmentIntro')}</p>
          <div>
            <label className="mb-1 block text-sm font-medium text-fg">
              {t('admin.completionNoteLabel')}
            </label>
            <textarea
              rows={4}
              value={completionNote}
              disabled={submitting}
              onChange={(e) => {
                setCompletionNote(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t('admin.completionNotePlaceholder')}
              className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-fg placeholder:text-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
            {error ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
          </div>
          {showDiagram ? (
            <VehicleInspectionDiagram
              value={partInspections}
              onChange={setPartInspections}
              disabled={submitting}
            />
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
