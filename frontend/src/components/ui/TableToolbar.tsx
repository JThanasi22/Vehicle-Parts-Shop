import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

interface TableToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  hasFilters?: boolean;
  onReset?: () => void;
  embedded?: boolean;
  children?: ReactNode;
}

export function TableToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  hasFilters,
  onReset,
  embedded,
  children,
}: TableToolbarProps) {
  const { t } = useI18n();

  const content = (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-5">
            <Input
              label={t('common.search')}
              placeholder={searchPlaceholder ?? t('admin.tableSearchPlaceholder')}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              icon={<Search className="h-4 w-4" />}
            />
          </div>
          {children}
        </div>
        {hasFilters && onReset ? (
          <div className="flex justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onReset}>
              {t('admin.resetFilters')}
            </Button>
          </div>
        ) : null}
      </div>
  );

  if (embedded) {
    return <div className="mb-6">{content}</div>;
  }

  return <Card className="mb-6">{content}</Card>;
}
