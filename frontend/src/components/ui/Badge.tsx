import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { t } from '@/features/i18n';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand';

const variants: Record<BadgeVariant, string> = {
  success:
    'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300',
  warning:
    'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  danger: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  info: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  neutral: 'bg-page text-muted border border-line',
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
};

interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Badge({ variant = 'neutral', icon, className, children }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        variants[variant],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

const orderStatusVariant: Record<string, BadgeVariant> = {
  CREATED: 'neutral',
  PAID: 'info',
  PREPARING: 'warning',
  SHIPPED: 'brand',
  DELIVERED: 'success',
  CANCELLED: 'danger',
  REFUNDED: 'danger',
};

const appointmentStatusVariant: Record<string, BadgeVariant> = {
  BOOKED: 'info',
  IN_PROGRESS: 'warning',
  DONE: 'success',
  CANCELLED: 'danger',
};

const roleVariant: Record<string, BadgeVariant> = {
  CUSTOMER: 'neutral',
  OPERATOR: 'info',
  ADMIN: 'brand',
};

export function OrderStatusBadge({ status }: { status: string }) {
  return <Badge variant={orderStatusVariant[status] ?? 'neutral'}>{t(`status.${status}`)}</Badge>;
}

export function AppointmentStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={appointmentStatusVariant[status] ?? 'neutral'}>
      {t(`appointmentStatus.${status}`)}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return <Badge variant={roleVariant[role] ?? 'neutral'}>{t(`roles.${role}`)}</Badge>;
}
