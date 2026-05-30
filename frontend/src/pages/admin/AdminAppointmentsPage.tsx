import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { KANBAN_APPOINTMENT_STATUSES, type KanbanAppointmentStatus } from '@/lib/appointmentWorkflow';
import type { AdminAppointment, Paginated } from '@/types/api';
import { AppointmentKanbanBoard } from '@/components/admin/AppointmentKanbanBoard';
import { AdminArchivedAppointmentsSection } from '@/components/admin/AdminArchivedAppointmentsSection';
import { AdminAppointmentDetailModal } from '@/components/admin/AdminAppointmentDetailModal';
import type { CompleteAppointmentPayload } from '@/components/admin/CompleteAppointmentModal';
import { Select } from '@/components/ui/Select';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { filterTableRows } from '@/lib/tableFilters';

export function AdminAppointmentsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [movingAppointmentId, setMovingAppointmentId] = useState<number | null>(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-appointments-board'],
    queryFn: async () => {
      const res = await api.get<Paginated<AdminAppointment>>('/admin/appointments', {
        params: { page: 1, pageSize: 200 },
      });
      return res.data;
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      completionNote,
      partInspections,
    }: {
      id: number;
      status: KanbanAppointmentStatus;
      completionNote?: string;
      partInspections?: CompleteAppointmentPayload['partInspections'];
    }) => {
      const res = await api.patch<AdminAppointment>(`/admin/appointments/${id}/status`, {
        status,
        ...(completionNote ? { completionNote } : {}),
        ...(partInspections?.length ? { partInspections } : {}),
      });
      return res.data;
    },
    onMutate: async ({ id, status, completionNote, partInspections }) => {
      setMovingAppointmentId(id);
      setError(null);
      await queryClient.cancelQueries({ queryKey: ['admin-appointments-board'] });
      const previous = queryClient.getQueryData<Paginated<AdminAppointment>>(['admin-appointments-board']);
      if (previous) {
        queryClient.setQueryData<Paginated<AdminAppointment>>(['admin-appointments-board'], {
          ...previous,
          items: previous.items.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status,
                  ...(completionNote ? { completionNote } : {}),
                  ...(partInspections ? { partInspections } : {}),
                }
              : a,
          ),
        });
      }
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['admin-appointments-board'], context.previous);
      }
      setError(getErrorMessage(err, t('admin.appointmentStatusUpdateFailed')));
    },
    onSettled: (_data, _err, vars) => {
      setMovingAppointmentId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-appointments-board'] });
      if (vars) {
        setSelectedAppointmentId((current) => (current === vars.id ? null : current));
      }
    },
  });

  const filteredAppointments = useMemo(() => {
    let items = data?.items ?? [];
    if (statusFilter) items = items.filter((a) => a.status === statusFilter);
    return filterTableRows(items, search, [
      (a) => a.customerName,
      (a) => a.customerEmail,
      (a) => a.vehicle?.make,
      (a) => a.vehicle?.model,
      (a) => a.vehicle?.licensePlate,
      (a) => a.notes,
    ]);
  }, [data, search, statusFilter]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
  };

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold">{t('admin.appointments')}</h1>
      <p className="mb-4 text-sm text-muted">{t('admin.appointmentsBoardHint')}</p>
      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('admin.appointmentsSearchPlaceholder')}
        hasFilters={Boolean(search.trim() || statusFilter)}
        onReset={resetFilters}
      >
        <div className="lg:col-span-4">
          <Select
            label={t('common.status')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">{t('admin.allStatuses')}</option>
            {KANBAN_APPOINTMENT_STATUSES.map((status) => (
              <option key={status} value={status}>{t(`status.${status}`)}</option>
            ))}
          </Select>
        </div>
      </TableToolbar>
      {error ? (
        <p
          className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <AppointmentKanbanBoard
        appointments={filteredAppointments}
        movingAppointmentId={movingAppointmentId}
        onMove={(appointmentId, status) => statusMutation.mutate({ id: appointmentId, status })}
        onAppointmentSelect={setSelectedAppointmentId}
      />
      <AdminArchivedAppointmentsSection
        appointments={filteredAppointments}
        onAppointmentSelect={setSelectedAppointmentId}
      />
      <AdminAppointmentDetailModal
        appointmentId={selectedAppointmentId}
        appointments={data?.items ?? []}
        onClose={() => setSelectedAppointmentId(null)}
        onStatusChange={(id, status, extras) =>
          statusMutation.mutate({
            id,
            status,
            completionNote: extras?.completionNote,
            partInspections: extras?.partInspections,
          })
        }
        statusChanging={statusMutation.isPending}
      />
    </div>
  );
}
