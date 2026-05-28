import { Loader2 } from 'lucide-react';
import { useI18n } from '@/features/i18n';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const sizes = {
  sm: 'h-4 w-4',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
};

export function Spinner({ size = 'md', label }: SpinnerProps) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-8">
      <Loader2 className={`${sizes[size]} animate-spin text-brand-600`} role="status" />
      <span className="text-sm text-muted">{label ?? t('common.loading')}</span>
    </div>
  );
}
