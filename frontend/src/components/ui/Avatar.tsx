import { clsx } from 'clsx';

interface AvatarProps {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-xl',
};

function getInitials(firstName?: string | null, lastName?: string | null, email?: string | null) {
  const f = firstName?.trim()?.[0];
  const l = lastName?.trim()?.[0];
  if (f || l) return `${f ?? ''}${l ?? ''}`.toUpperCase();
  return (email?.trim()?.[0] ?? '?').toUpperCase();
}

export function Avatar({ firstName, lastName, email, size = 'md', className }: AvatarProps) {
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-semibold text-white shadow-soft',
        sizes[size],
        className,
      )}
      aria-hidden="true"
    >
      {getInitials(firstName, lastName, email)}
    </span>
  );
}
