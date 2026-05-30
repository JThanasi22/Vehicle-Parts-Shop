import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { t } from '@/features/i18n';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand';

export const badgeVariantStyles: Record<BadgeVariant, string> = {
  success:
    'border border-green-200 bg-green-100 text-green-700 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300',
  warning:
    'border border-amber-200 bg-amber-100 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  danger:
    'border border-red-200 bg-red-100 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300',
  info: 'border border-sky-200 bg-sky-100 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  neutral: 'border border-line bg-page text-muted',
  brand:
    'border border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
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
        badgeVariantStyles[variant],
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

export const appointmentStatusVariant: Record<string, BadgeVariant> = {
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
