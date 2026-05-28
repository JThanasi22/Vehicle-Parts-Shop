import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../features/i18n';
import { Button } from '@/components/ui/Button';

export function ErrorPage() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
        <AlertTriangle className="h-8 w-8" />
      </span>
      <h1 className="text-5xl font-extrabold text-fg">500</h1>
      <p className="text-muted">{t('errors.server')}</p>
      <Link to="/">
        <Button variant="secondary">{t('nav.home')}</Button>
      </Link>
    </div>
  );
}
