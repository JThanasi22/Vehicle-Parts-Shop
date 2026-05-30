import { Navigate, Outlet } from 'react-router-dom';
import { useIsAuthenticated, useIsOperator } from '@/features/auth/store';
import { Topbar } from './Topbar';

export function AppLayout() {
  const isAuth = useIsAuthenticated();
  const isOperator = useIsOperator();

  if (!isAuth) {
    return <Navigate to="/login" replace />;
  }

  if (isOperator) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Topbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
