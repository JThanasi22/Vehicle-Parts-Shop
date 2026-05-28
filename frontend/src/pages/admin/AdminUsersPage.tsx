import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { sq } from '@/features/i18n/sq';
import { api } from '@/lib/api';
import { fullName } from '@/lib/format';
import type { AdminUser, Paginated, Role } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';

export function AdminUsersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page],
    queryFn: async () => {
      const res = await api.get<Paginated<AdminUser>>('/admin/users', { params: { page, pageSize: 20 } });
      return res.data;
    },
  });

  const patchMutation = useMutation({
    mutationFn: async ({ id, role, isActive }: { id: number; role?: Role; isActive?: boolean }) => {
      const res = await api.patch<AdminUser>(`/admin/users/${id}`, { role, isActive });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  if (isLoading) return <Spinner />;

  const roles: Role[] = ['CUSTOMER', 'OPERATOR', 'ADMIN'];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t('admin.users')}</h1>
      <Table<AdminUser>
        keyField="id"
        data={data?.items ?? []}
        columns={[
          { key: 'email', header: t('common.email') },
          { key: 'name', header: t('common.firstName'), render: (row) => fullName(row.firstName, row.lastName) },
          { key: 'role', header: t('admin.role'), render: (row) => (
            <Select
              value={row.role}
              onChange={(e) => patchMutation.mutate({ id: row.id, role: e.target.value as Role })}
              className="min-w-[9rem] py-1.5"
            >
              {roles.map((r) => (
                <option key={r} value={r}>{sq.roles[r]}</option>
              ))}
            </Select>
          )},
          { key: 'isActive', header: t('admin.active'), render: (row) => (
            <Button
              variant={row.isActive ? 'secondary' : 'danger'}
              size="sm"
              onClick={() => patchMutation.mutate({ id: row.id, isActive: !row.isActive })}
            >
              {row.isActive ? t('admin.active') : t('admin.inactive')}
            </Button>
          )},
        ]}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Button>
        <Button variant="secondary" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(page + 1)}>→</Button>
      </div>
    </div>
  );
}
