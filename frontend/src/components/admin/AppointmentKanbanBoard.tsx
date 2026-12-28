import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Calendar, Car, GripVertical, MapPin, MoreHorizontal, User, Wrench } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { formatAppointmentStatus, formatDateTime } from '@/lib/format';
import {
  ACTIVE_APPOINTMENT_KANBAN_STATUSES,
  canDragAppointment,
  canTransitionAppointmentStatus,
  type ActiveAppointmentKanbanStatus,
  type KanbanAppointmentStatus,
} from '@/lib/appointmentWorkflow';
import type { AdminAppointment } from '@/types/api';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/Button';

const KANBAN_CARD_SLOT_PX = 148;
const KANBAN_CARD_GAP_PX = 12;
const KANBAN_VISIBLE_CARDS = 5;
const KANBAN_COLUMN_MAX_HEIGHT =
  KANBAN_VISIBLE_CARDS * KANBAN_CARD_SLOT_PX + (KANBAN_VISIBLE_CARDS - 1) * KANBAN_CARD_GAP_PX;

interface AppointmentKanbanBoardProps {
  appointments: AdminAppointment[];
  onMove: (appointmentId: number, status: KanbanAppointmentStatus) => void;
  onAppointmentSelect: (appointmentId: number) => void;
  movingAppointmentId: number | null;
}

const COLUMN_ACCENT: Record<ActiveAppointmentKanbanStatus, string> = {
  BOOKED: 'bg-sky-500',
  IN_PROGRESS: 'bg-amber-500',
};

const COLUMN_HEADER_BG: Record<ActiveAppointmentKanbanStatus, string> = {
  BOOKED: 'from-sky-500/15 to-transparent',
  IN_PROGRESS: 'from-amber-500/15 to-transparent',
};

interface AppointmentKanbanCardProps {
  appointment: AdminAppointment;
  accentClass: string;
  openHint: string;
  draggable: boolean;
  isMoving: boolean;
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpenDetails: () => void;
}

function AppointmentKanbanCard({
  appointment,
  accentClass,
  openHint,
  draggable,
  isMoving,
  isDragging,
  onDragStart,
  onDragEnd,
  onOpenDetails,
}: AppointmentKanbanCardProps) {
  const { t } = useI18n();
  const dragMovedRef = useRef(false);
  const vehicle = appointment.vehicle;
  const vehicleLabel = vehicle
    ? `${vehicle.make} ${vehicle.model} (${vehicle.year})`
    : null;

  const handleCardClick = () => {
    if (dragMovedRef.current) return;
    onOpenDetails();
  };

  return (
    <div
      draggable={draggable && !isMoving}
      onDragStart={() => {
        dragMovedRef.current = false;
        onDragStart();
      }}
      onDrag={() => {
        dragMovedRef.current = true;
      }}
      onDragEnd={onDragEnd}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={openHint}
      className={clsx(
        'group relative shrink-0 overflow-hidden rounded-xl border border-line bg-card shadow-card transition-all duration-200',
        'cursor-pointer hover:-translate-y-0.5 hover:border-brand-300/60 hover:shadow-lift',
        draggable && 'active:cursor-grabbing',
        !draggable && 'opacity-95',
        isMoving && 'pointer-events-none scale-[0.98] opacity-50',
        isDragging && 'ring-2 ring-brand-400 ring-offset-2 ring-offset-page',
      )}
      style={{ minHeight: KANBAN_CARD_SLOT_PX }}
    >
      <span className={clsx('absolute inset-y-0 left-0 w-1', accentClass)} aria-hidden />
      <div className="p-4 pl-5">
        <div className="mb-3 flex items-start justify-between gap-1">
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-fg">
            {appointment.serviceType?.name ?? t('appointments.serviceType')}
          </p>
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100"
              aria-label={t('admin.appointmentDetails')}
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetails();
              }}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
            {draggable ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-md text-faint opacity-0 transition-opacity group-hover:opacity-100">
                <GripVertical className="h-4 w-4" aria-hidden />
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Calendar className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
          <span>{formatDateTime(appointment.scheduledAt)}</span>
        </div>
        {appointment.customerName || appointment.customerEmail ? (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <User className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            <span className="truncate">{appointment.customerName ?? appointment.customerEmail}</span>
          </div>
        ) : null}
        {vehicleLabel ? (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Car className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            <span className="truncate">{vehicleLabel}</span>
          </div>
        ) : null}
        {appointment.serviceCenter?.name ? (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            <span className="truncate">{appointment.serviceCenter.name}</span>
          </div>
        ) : null}
        <p className="mt-3 flex items-center gap-1 text-[11px] leading-snug text-faint">
          <Wrench className="h-3 w-3 shrink-0" aria-hidden />
          {openHint}
        </p>
      </div>
    </div>
  );
}

export function AppointmentKanbanBoard({
  appointments,
  onMove,
  onAppointmentSelect,
  movingAppointmentId,
}: AppointmentKanbanBoardProps) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState<{ appointmentId: number; fromStatus: string } | null>(
    null,
  );
  const [dropTarget, setDropTarget] = useState<ActiveAppointmentKanbanStatus | null>(null);

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(
      ACTIVE_APPOINTMENT_KANBAN_STATUSES.map((s) => [s, [] as AdminAppointment[]]),
    ) as Record<ActiveAppointmentKanbanStatus, AdminAppointment[]>;
    for (const appointment of appointments) {
      if (ACTIVE_APPOINTMENT_KANBAN_STATUSES.includes(appointment.status as ActiveAppointmentKanbanStatus)) {
        map[appointment.status as ActiveAppointmentKanbanStatus].push(appointment);
      }
    }
    for (const status of ACTIVE_APPOINTMENT_KANBAN_STATUSES) {
      map[status].sort(
        (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
      );
    }
    return map;
  }, [appointments]);

  const handleDragStart = (appointment: AdminAppointment) => {
    if (!canDragAppointment(appointment.status)) return;
    setDragging({ appointmentId: appointment.id, fromStatus: appointment.status });
  };

  const handleDragEnd = () => {
    setDragging(null);
    setDropTarget(null);
  };

  const handleDragOver = (e: DragEvent, columnStatus: ActiveAppointmentKanbanStatus) => {
    if (!dragging) return;
    if (!canTransitionAppointmentStatus(dragging.fromStatus, columnStatus)) return;
    e.preventDefault();
    setDropTarget(columnStatus);
  };

  const handleDrop = (e: DragEvent, columnStatus: ActiveAppointmentKanbanStatus) => {
    e.preventDefault();
    if (!dragging) return;
    if (!canTransitionAppointmentStatus(dragging.fromStatus, columnStatus)) return;
    onMove(dragging.appointmentId, columnStatus);
    setDragging(null);
    setDropTarget(null);
  };

  return (
    <div className="kanban-scroll flex gap-5 overflow-x-auto pb-2 pt-1">
      {ACTIVE_APPOINTMENT_KANBAN_STATUSES.map((columnStatus) => {
        const columnAppointments = byStatus[columnStatus];
        const isValidDrop =
          dragging != null && canTransitionAppointmentStatus(dragging.fromStatus, columnStatus);
        const isActiveTarget = dropTarget === columnStatus && isValidDrop;
        const accent = COLUMN_ACCENT[columnStatus];
        const scrollable = columnAppointments.length > KANBAN_VISIBLE_CARDS;
        const openHint = t('admin.clickToOpenAppointment');

        return (
          <div
            key={columnStatus}
            className={clsx(
              'flex w-[17.5rem] shrink-0 flex-col rounded-2xl border border-line bg-page/80 shadow-soft backdrop-blur-sm',
              isActiveTarget && 'border-brand-400 bg-brand-500/5 ring-2 ring-brand-400/40',
              dragging && !isValidDrop && 'opacity-50 saturate-50',
            )}
            onDragOver={(e) => handleDragOver(e, columnStatus)}
            onDragLeave={() => setDropTarget(null)}
            onDrop={(e) => handleDrop(e, columnStatus)}
          >
            <div
              className={clsx(
                'relative shrink-0 overflow-hidden rounded-t-2xl border-b border-line bg-gradient-to-b px-4 py-3.5',
                COLUMN_HEADER_BG[columnStatus],
              )}
            >
              <span className={clsx('absolute inset-y-0 left-0 w-1', accent)} aria-hidden />
              <div className="flex items-center justify-between gap-2 pl-2">
                <h2 className="text-sm font-semibold text-fg">
                  {formatAppointmentStatus(columnStatus)}
                </h2>
                <span
                  className={clsx(
                    'inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full px-2 text-xs font-semibold tabular-nums',
                    columnAppointments.length > 0
                      ? 'bg-card text-fg shadow-soft'
                      : 'bg-page text-faint',
                  )}
                >
                  {columnAppointments.length}
                </span>
              </div>
            </div>
            <div
              className={clsx(
                'flex flex-col gap-3 p-3',
                columnAppointments.length === 0 && 'min-h-[14rem]',
                scrollable && 'kanban-column-scroll overflow-y-auto overflow-x-hidden',
              )}
              style={scrollable ? { maxHeight: KANBAN_COLUMN_MAX_HEIGHT } : undefined}
            >
              {columnAppointments.map((appointment) => (
                <AppointmentKanbanCard
                  key={appointment.id}
                  appointment={appointment}
                  accentClass={accent}
                  openHint={openHint}
                  draggable={canDragAppointment(appointment.status)}
                  isMoving={movingAppointmentId === appointment.id}
                  isDragging={dragging?.appointmentId === appointment.id}
                  onDragStart={() => handleDragStart(appointment)}
                  onDragEnd={handleDragEnd}
                  onOpenDetails={() => onAppointmentSelect(appointment.id)}
                />
              ))}
              {columnAppointments.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line/80 bg-card/40 px-3 py-8">
                  <p className="text-center text-xs leading-relaxed text-faint">
                    {t('admin.appointmentsColumnEmpty')}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
