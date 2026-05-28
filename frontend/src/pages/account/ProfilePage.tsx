import { useQuery } from '@tanstack/react-query';
import { BadgePercent, Mail, Phone, User as UserIcon, Wallet } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { useAuthStore } from '@/features/auth/store';
import { api } from '@/lib/api';
import { formatCurrency, fullName } from '@/lib/format';
import type { Profile } from '@/types/api';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge } from '@/components/ui/Badge';

export function ProfilePage() {
  const { t } = useI18n();
  const user = useAuthStore((s) => s.user);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const res = await api.get<{ user: typeof user; profile: Profile | null }>('/auth/me');
      return res.data;
    },
  });

  if (isLoading) return <Spinner />;
  if (isError) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  const profile = data?.profile;

  const stats = [
    {
      icon: Wallet,
      label: t('account.totalSpent'),
      value: formatCurrency(profile?.totalSpent ?? 0),
    },
    {
      icon: BadgePercent,
      label: t('account.tier'),
      value: profile?.discountTier?.label ?? t('account.noTier'),
    },
  ];

  const details = [
    { icon: Mail, label: t('common.email'), value: user?.email },
    { icon: UserIcon, label: t('common.firstName'), value: fullName(user?.firstName ?? null, user?.lastName ?? null) },
    ...(user?.phone ? [{ icon: Phone, label: t('common.phone'), value: user.phone }] : []),
  ];

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Avatar firstName={user?.firstName} lastName={user?.lastName} email={user?.email} size="lg" />
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold text-fg">
              {fullName(user?.firstName ?? null, user?.lastName ?? null)}
            </h2>
            <p className="truncate text-muted">{user?.email}</p>
            {user?.role && (
              <div className="mt-2 flex justify-center sm:justify-start">
                <RoleBadge role={user.role} />
              </div>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {stats.map((stat) => (
          <Card key={stat.label} bodyClassName="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
              <stat.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm text-muted">{stat.label}</p>
              <p className="text-lg font-bold text-fg">{stat.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card title={t('account.accountDetails')}>
        <dl className="divide-y divide-line">
          {details.map((d) => (
            <div key={d.label} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <dt className="flex items-center gap-2 text-sm text-muted">
                <d.icon className="h-4 w-4 text-faint" />
                {d.label}
              </dt>
              <dd className="text-sm font-medium text-fg">{d.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
