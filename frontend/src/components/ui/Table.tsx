import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyField: keyof T | ((row: T) => string | number);
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
}

export function Table<T extends object>({
  columns,
  data,
  keyField,
  emptyMessage,
  onRowClick,
}: TableProps<T>) {
  const getKey = (row: T, index: number) => {
    if (typeof keyField === 'function') return keyField(row);
    return String(row[keyField] ?? index);
  };

  if (data.length === 0 && emptyMessage) {
    return (
      <div className="rounded-2xl border border-line bg-card px-6 py-12 text-center text-muted shadow-card">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card shadow-card">
      <table className="min-w-full divide-y divide-line">
        <thead className="bg-page">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={clsx(
                  'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted',
                  col.className,
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((row, index) => (
            <tr
              key={getKey(row, index)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={clsx(
                'transition-colors',
                onRowClick && 'cursor-pointer hover:bg-page',
              )}
            >
              {columns.map((col) => (
                <td key={col.key} className={clsx('px-4 py-3 text-sm text-fg', col.className)}>
                  {col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
