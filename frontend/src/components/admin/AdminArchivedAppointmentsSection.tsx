import { useI18n } from '@/features/i18n';
import type { AdminAppointment } from '@/types/api';
import { AdminArchivedAppointmentsTable } from './AdminArchivedAppointmentsTable';

interface AdminArchivedAppointmentsSectionProps {
  appointments: AdminAppointment[];
  onAppointmentSelect: (appointmentId: number) => void;
}

export function AdminArchivedAppointmentsSection({
  appointments,
  onAppointmentSelect,
}: AdminArchivedAppointmentsSectionProps) {
  const { t } = useI18n();

  return (
    <section className="mt-10">
      <h2 className="mb-1 text-lg font-semibold text-fg">{t('admin.archivedAppointmentsTitle')}</h2>
      <p className="mb-4 text-sm text-muted">{t('admin.archivedAppointmentsHint')}</p>
      <AdminArchivedAppointmentsTable
        appointments={appointments}
        onAppointmentSelect={onAppointmentSelect}
      />
    </section>
  );
}
