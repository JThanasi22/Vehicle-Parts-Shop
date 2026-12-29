import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  Calendar,
  ChevronDown,
  LayoutDashboard,
  LogIn,
  LogOut,
  type LucideIcon,
  MapPin,
  Menu,
  Package,
  Receipt,
  ShoppingCart,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { useAuthStore, useIsAdmin, useIsAuthenticated } from '@/features/auth/store';
import { useCartStore } from '@/features/cart/store';
import { Avatar } from '@/components/ui/Avatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function Topbar() {
  const { t } = useI18n();
  const isAuth = useIsAuthenticated();
  const isAdmin = useIsAdmin();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const cartCount = useCartStore((s) => s.totalItems());

  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const links: NavItem[] = [
    { to: '/catalog', label: t('nav.catalog'), icon: Package },
    ...(isAuth
      ? [
          { to: '/cart', label: t('nav.cart'), icon: ShoppingCart, badge: cartCount },
          { to: '/orders', label: t('nav.orders'), icon: Receipt },
          { to: '/appointments', label: t('nav.appointments'), icon: Calendar },
        ]
      : []),
  ];

  const handleLogout = () => {
    logout();
    setUserOpen(false);
    setMenuOpen(false);
    navigate('/');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300' : 'text-muted hover:bg-page hover:text-fg',
    );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-card/80 backdrop-blur supports-[backdrop-filter]:bg-card/70">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-fg">
          <img src="/logo.svg" alt={t('appName')} className="h-9 w-9 rounded-xl object-contain" />
          {t('appName')}
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              <span className="relative">
                <link.icon className="h-4 w-4" />
                {link.badge ? (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                    {link.badge}
                  </span>
                ) : null}
              </span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          {isAuth ? (
            <div className="relative hidden md:block" ref={userRef}>
              <button
                type="button"
                onClick={() => setUserOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg p-1 pr-2 text-sm font-medium text-fg transition-colors hover:bg-page"
              >
                <Avatar firstName={user?.firstName} lastName={user?.lastName} email={user?.email} size="sm" />
                <ChevronDown className="h-4 w-4 text-muted" />
              </button>
              {userOpen && (
                <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-line bg-card p-1.5 shadow-lift animate-fade-in">
                  <div className="border-b border-line px-3 py-2">
                    <p className="truncate text-sm font-medium text-fg">{user?.email}</p>
                  </div>
                  {isAdmin && (
                    <UserMenuLink to="/admin" icon={LayoutDashboard} label={t('admin.adminPanelCta')} onClick={() => setUserOpen(false)} />
                  )}
                  <UserMenuLink to="/account/profile" icon={User} label={t('nav.account')} onClick={() => setUserOpen(false)} />
                  <UserMenuLink to="/account/addresses" icon={MapPin} label={t('account.addressesTitle')} onClick={() => setUserOpen(false)} />
                  <UserMenuLink to="/orders" icon={Receipt} label={t('nav.orders')} onClick={() => setUserOpen(false)} />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-page hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-page"
              >
                <LogIn className="h-4 w-4" />
                {t('nav.login')}
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white shadow-soft transition-colors hover:bg-brand-700 active:bg-brand-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-page"
              >
                <UserPlus className="h-4 w-4" />
                {t('nav.register')}
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-page hover:text-fg md:hidden"
            aria-label="Menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-line bg-card px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={linkClass} onClick={() => setMenuOpen(false)}>
                <link.icon className="h-4 w-4" />
                {link.label}
                {link.badge ? <span className="ml-auto text-xs text-muted">({link.badge})</span> : null}
              </NavLink>
            ))}
            <div className="my-2 border-t border-line" />
            {isAuth ? (
              <>
                {isAdmin && (
                  <NavLink to="/admin" className={linkClass} onClick={() => setMenuOpen(false)}>
                    <LayoutDashboard className="h-4 w-4" />
                    {t('admin.adminPanelCta')}
                  </NavLink>
                )}
                <NavLink to="/account/profile" className={linkClass} onClick={() => setMenuOpen(false)}>
                  <User className="h-4 w-4" />
                  {t('nav.account')}
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass} onClick={() => setMenuOpen(false)}>
                  <LogIn className="h-4 w-4" />
                  {t('nav.login')}
                </NavLink>
                <NavLink to="/register" className={linkClass} onClick={() => setMenuOpen(false)}>
                  <UserPlus className="h-4 w-4" />
                  {t('nav.register')}
                </NavLink>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

function UserMenuLink({
  to,
  icon: Icon,
  label,
  onClick,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-fg transition-colors hover:bg-page"
    >
      <Icon className="h-4 w-4 text-muted" />
      {label}
    </Link>
  );
}
