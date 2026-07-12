import { Navigate, Outlet } from 'react-router-dom';
import { useIsAuthenticated, useIsOperator } from '@/features/auth/store';
import { Topbar } from './Topbar';

export function PublicLayout() {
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
        © 2026 Autoparts &nbsp; Powerd by: IJ Technologys
      </footer>
    </div>
  );
}
