import { clsx } from 'clsx';
import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  hover?: boolean;
  bodyClassName?: string;
}

export function Card({
  title,
  subtitle,
  icon,
  actions,
  hover,
  className,
  bodyClassName,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={clsx(
        'rounded-2xl border border-line bg-card shadow-card transition-shadow',
        hover && 'hover:shadow-lift',
        className,
      )}
      {...props}
    >
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            {icon && (
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
                {icon}
              </span>
            )}
            <div>
              {title && <h2 className="text-base font-semibold text-fg">{title}</h2>}
              {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
            </div>
          </div>
          {actions}
        </div>
      )}
      <div className={clsx('p-6', bodyClassName)}>{children}</div>
    </div>
  );
}
