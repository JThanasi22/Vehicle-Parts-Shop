import { clsx } from 'clsx';
import { forwardRef, type SelectHTMLAttributes } from 'react';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className={clsx('block text-sm font-medium', error ? 'text-red-600 dark:text-red-400' : 'text-fg')}
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={clsx(
            'block w-full rounded-lg border bg-card px-3 py-2 text-sm text-fg shadow-soft focus:outline-none focus:ring-2 focus:ring-brand-500/40',
            error
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30'
              : 'border-line focus:border-brand-500',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    );
  },
);

Select.displayName = 'Select';
