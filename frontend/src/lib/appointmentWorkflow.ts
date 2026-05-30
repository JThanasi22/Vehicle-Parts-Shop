export const ACTIVE_APPOINTMENT_KANBAN_STATUSES = ['BOOKED', 'IN_PROGRESS'] as const;

export const ARCHIVED_APPOINTMENT_STATUSES = ['DONE', 'CANCELLED'] as const;

export const KANBAN_APPOINTMENT_STATUSES = [
  ...ACTIVE_APPOINTMENT_KANBAN_STATUSES,
  ...ARCHIVED_APPOINTMENT_STATUSES,
] as const;

export type ActiveAppointmentKanbanStatus = (typeof ACTIVE_APPOINTMENT_KANBAN_STATUSES)[number];
export type ArchivedAppointmentStatus = (typeof ARCHIVED_APPOINTMENT_STATUSES)[number];
export type KanbanAppointmentStatus = (typeof KANBAN_APPOINTMENT_STATUSES)[number];

const TRANSITIONS: Record<KanbanAppointmentStatus, KanbanAppointmentStatus[]> = {
  BOOKED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['DONE', 'CANCELLED'],
  DONE: [],
  CANCELLED: [],
};

export function canTransitionAppointmentStatus(from: string, to: string): boolean {
  if (from === to) return false;
  const allowed = TRANSITIONS[from as KanbanAppointmentStatus];
  if (!allowed) return false;
  return allowed.includes(to as KanbanAppointmentStatus);
}

export function canDragAppointment(status: string): boolean {
  const allowed = TRANSITIONS[status as KanbanAppointmentStatus] ?? [];
  return allowed.some((s) =>
    ACTIVE_APPOINTMENT_KANBAN_STATUSES.includes(s as ActiveAppointmentKanbanStatus),
  );
}

export function getAppointmentArchiveAction(
  appointmentStatus: string,
): 'DONE' | 'CANCELLED' | null {
  if (appointmentStatus === 'IN_PROGRESS') return 'DONE';
  if (appointmentStatus === 'BOOKED') return 'CANCELLED';
  return null;
}
