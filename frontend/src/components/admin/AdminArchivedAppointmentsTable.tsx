import { useMemo } from 'react';
import { useI18n } from '@/features/i18n';
import { formatDateTime } from '@/lib/format';
import { ARCHIVED_APPOINTMENT_STATUSES } from '@/lib/appointmentWorkflow';
import type { AdminAppointment } from '@/types/api';
import { AppointmentStatusBadge } from '@/components/ui/Badge';
import { Table } from '@/components/ui/Table';

interface AdminArchivedAppointmentsTableProps {
  appointments: AdminAppointment[];
  onAppointmentSelect: (appointmentId: number) => void;
}

export function AdminArchivedAppointmentsTable({
  appointments,
  onAppointmentSelect,
}: AdminArchivedAppointmentsTableProps) {
  const { t } = useI18n();

  const archived = useMemo(
    () =>
      appointments
        .filter((a) =>
          ARCHIVED_APPOINTMENT_STATUSES.includes(
            a.status as (typeof ARCHIVED_APPOINTMENT_STATUSES)[number],
          ),
        )
        .sort(
          (a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime(),
        ),
    [appointments],
  );

  return (
    <Table
      data={archived}
      keyField="id"
      emptyMessage={t('admin.archivedAppointmentsEmpty')}
      onRowClick={(row) => onAppointmentSelect(row.id)}
      columns={[
        {
          key: 'status',
          header: t('common.status'),
          render: (row) => <AppointmentStatusBadge status={row.status} />,
        },
        {
          key: 'customer',
          header: t('admin.appointmentCustomer'),
          render: (row) => row.customerName ?? row.customerEmail ?? '—',
        },
        {
          key: 'service',
          header: t('appointments.serviceType'),
          render: (row) => row.serviceType?.name ?? '—',
        },
        {
          key: 'scheduledAt',
          header: t('appointments.date'),
          render: (row) => formatDateTime(row.scheduledAt),
        },
        {
          key: 'center',
          header: t('appointments.serviceCenter'),
          render: (row) => row.serviceCenter?.name ?? '—',
        },
      ]}
    />
  );
}
