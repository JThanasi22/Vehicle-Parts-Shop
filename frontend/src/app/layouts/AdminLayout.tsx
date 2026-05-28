import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  ArrowLeft,
  KeyRound,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Package,
  ShoppingBag,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { useAuthStore, useIsAdmin, useIsAuthenticated } from '@/features/auth/store';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function AdminLayout() {
  const { t } = useI18n();
  const isAuth = useIsAuthenticated();
  const isAdmin = useIsAdmin();
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const location = useLocation();

  if (!isAuth) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const navItems: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
    { to: '/admin', label: t('admin.dashboard'), icon: LayoutDashboard, end: true },
    { to: '/admin/orders', label: t('admin.orders'), icon: ShoppingBag },
    { to: '/admin/users', label: t('admin.users'), icon: Users },
    { to: '/admin/parts', label: t('admin.parts'), icon: Package },
    { to: '/admin/zones', label: t('admin.zones'), icon: Truck },
    { to: '/admin/api-keys', label: t('admin.apiKeys'), icon: KeyRound },
  ];

  return (
    <div className="flex min-h-screen bg-page">
      <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-card">
        <div className="flex items-center gap-2 border-b border-line px-6 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-soft">
            <Wrench className="h-5 w-5" />
          </span>
          <Link to="/admin" className="text-lg font-bold text-fg">
            {t('nav.admin')}
          </Link>
        </div>
        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                    : 'text-muted hover:bg-page hover:text-fg',
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-line p-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted hover:text-brand-600">
              <ArrowLeft className="h-4 w-4" />
              {t('nav.home')}
            </Link>
            <ThemeToggle />
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => { logout(); navigate('/'); }}>
            <LogOut className="h-4 w-4" />
            {t('nav.logout')}
          </Button>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <main className="flex-1 overflow-auto p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
