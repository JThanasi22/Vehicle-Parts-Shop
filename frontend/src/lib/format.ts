import { format as dateFnsFormat } from 'date-fns';
import { sq } from '@/features/i18n/sq';
import type { Address } from '@/types/api';

const currencyFormatter = new Intl.NumberFormat('sq-AL', {
  style: 'currency',
  currency: 'EUR',
});

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return dateFnsFormat(date, 'dd/MM/yyyy');
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return dateFnsFormat(date, 'dd/MM/yyyy HH:mm');
}

export function formatOrderStatus(status: string): string {
  const labels = sq.status as Record<string, string>;
  return labels[status] ?? status;
}

export function formatAppointmentStatus(status: string): string {
  const labels = sq.appointmentStatus as Record<string, string>;
  return labels[status] ?? status;
}

export function fullName(firstName: string | null, lastName: string | null): string {
  return [firstName, lastName].filter(Boolean).join(' ') || '—';
}

/** Short label for address dropdowns (cart checkout) — tag only, not street address. */
export function formatAddressChoiceLabel(addr: Pick<Address, 'label' | 'isDefault'>): string {
  const tag = addr.label?.trim();
  if (tag) {
    return addr.isDefault ? `${tag} (${sq.account.defaultAddress})` : tag;
  }
  return addr.isDefault ? sq.account.defaultAddress : sq.account.unnamedAddress;
}
