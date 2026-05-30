import { Navigate, Outlet } from 'react-router-dom';
import { useI18n } from '@/features/i18n';
import { useIsAuthenticated, useIsOperator } from '@/features/auth/store';
import { Topbar } from './Topbar';

export function PublicLayout() {
  const { t } = useI18n();
  const isAuth = useIsAuthenticated();
  const isOperator = useIsOperator();

  if (isAuth && isOperator) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Topbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-card py-6 text-center text-sm text-muted">
        © {new Date().getFullYear()} {t('appName')}
      </footer>
    </div>
  );
}
