import { NavLink, Outlet } from 'react-router-dom';
import { clsx } from 'clsx';
import { Car, MapPin, type LucideIcon, User } from 'lucide-react';
import { useI18n } from '@/features/i18n';

export function AccountLayout() {
  const { t } = useI18n();

  const tabs: { to: string; label: string; icon: LucideIcon }[] = [
    { to: '/account/profile', label: t('account.profileTitle'), icon: User },
    { to: '/account/addresses', label: t('account.addressesTitle'), icon: MapPin },
    { to: '/account/vehicles', label: t('account.vehiclesTitle'), icon: Car },
  ];

  return (
    <div>
      <nav className="mb-6 flex flex-wrap gap-1 border-b border-line">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              clsx(
                '-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'border-brand-600 text-brand-700 dark:text-brand-300'
                  : 'border-transparent text-muted hover:text-fg',
              )
            }
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
