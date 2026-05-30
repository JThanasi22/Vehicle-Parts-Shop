import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useI18n } from '@/features/i18n';
import { sq } from '@/features/i18n/sq';
import { useAuthStore } from '@/features/auth/store';
import { api, getErrorMessage } from '@/lib/api';
import { fullName } from '@/lib/format';
import type { AdminUser, Paginated, Role, Warehouse } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface DiscountTier {
  id: number;
  code: string;
  label: string;
}

interface UserForm {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: Role;
  discountTierId: string;
  warehouseId: string;
}

export function AdminUsersPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [passwordUser, setPasswordUser] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin-users', page, search, roleFilter, activeFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, pageSize: 20 };
      const q = search.trim();
      if (q) params.q = q;
      if (roleFilter) params.role = roleFilter;
      if (activeFilter === 'active') params.isActive = 'true';
      if (activeFilter === 'inactive') params.isActive = 'false';
      const res = await api.get<Paginated<AdminUser>>('/admin/users', { params });
      return res.data;
    },
  });

  const { data: tiers } = useQuery({
    queryKey: ['admin-discount-tiers'],
    queryFn: async () => {
      const res = await api.get<DiscountTier[]>('/admin/discount-tiers');
      return res.data;
    },
  });

  const { data: warehouses } = useQuery({
    queryKey: ['admin-warehouses'],
    queryFn: async () => {
      const res = await api.get<Warehouse[]>('/admin/warehouses');
      return res.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<UserForm>();

  const watchedRole = watch('role');

  const patchMutation = useMutation({
    mutationFn: async (payload: {
      id: number;
      role?: Role;
      isActive?: boolean;
      discountTierId?: number | null;
      warehouseId?: number | null;
    }) => {
      const { id, ...body } = payload;
      const res = await api.patch<AdminUser>(`/admin/users/${id}`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const createMutation = useMutation({
    mutationFn: async (form: UserForm) => {
      const res = await api.post<AdminUser>('/admin/users', {
        email: form.email,
        password: form.password,
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone || undefined,
        role: form.role,
        discountTierId: form.discountTierId === '' ? null : Number(form.discountTierId),
        warehouseId: form.warehouseId === '' ? null : Number(form.warehouseId),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setCreateOpen(false);
      setFormError('');
      reset();
    },
    onError: (err) => {
      const fallback = t('admin.userCreateFailed');
      const msg = getErrorMessage(err, fallback);
      setFormError(msg.includes('registered') ? t('admin.userEmailExists') : msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/users/${id}`);
    },
    onSuccess: () => {
      setFormError('');
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, t('admin.userDeleteFailed'))),
  });

  const passwordMutation = useMutation({
    mutationFn: async ({ id, password }: { id: number; password: string }) => {
      await api.patch(`/admin/users/${id}`, { password });
    },
    onSuccess: () => {
      setPasswordUser(null);
      setNewPassword('');
      setPasswordError('');
    },
    onError: () => {
      setPasswordError(t('admin.passwordResetError'));
    },
  });

  const openCreate = () => {
    setFormError('');
    reset({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      phone: '',
      role: 'CUSTOMER',
      discountTierId: '',
      warehouseId: '',
    });
    setCreateOpen(true);
  };

  const onCreateSubmit = (form: UserForm) => {
    if (form.password.length < 8) {
      setFormError(t('auth.passwordMin'));
      return;
    }
    setFormError('');
    createMutation.mutate(form);
  };

  const savePassword = () => {
    if (newPassword.length < 8) {
      setPasswordError(t('auth.passwordMin'));
      return;
    }
    if (!passwordUser) return;
    passwordMutation.mutate({ id: passwordUser.id, password: newPassword });
  };

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('');
    setActiveFilter('');
    setPage(1);
  };

  const hasFilters = Boolean(search.trim() || roleFilter || activeFilter);
  const roles: Role[] = ['CUSTOMER', 'OPERATOR', 'ADMIN', 'SERVICE'];
  const showWarehouse = watchedRole === 'OPERATOR' || watchedRole === 'SERVICE';
  const items = data?.items ?? [];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('admin.users')}</h1>
        <Button onClick={openCreate}>{t('admin.createUser')}</Button>
      </div>
      {formError && !createOpen ? (
        <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200" role="alert">
          {formError}
        </p>
      ) : null}
      <TableToolbar
        search={search}
        onSearchChange={(value) => { setSearch(value); setPage(1); }}
        searchPlaceholder={t('admin.usersSearchPlaceholder')}
        hasFilters={hasFilters}
        onReset={resetFilters}
      >
        <div className="lg:col-span-3">
          <Select
            label={t('admin.role')}
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          >
            <option value="">{t('common.all')}</option>
            {roles.map((r) => (
              <option key={r} value={r}>{sq.roles[r]}</option>
            ))}
          </Select>
        </div>
        <div className="lg:col-span-4">
          <Select
            label={t('admin.active')}
            value={activeFilter}
            onChange={(e) => { setActiveFilter(e.target.value); setPage(1); }}
          >
            <option value="">{t('admin.allStatuses')}</option>
            <option value="active">{t('admin.active')}</option>
            <option value="inactive">{t('admin.inactive')}</option>
          </Select>
        </div>
      </TableToolbar>
      {items.length === 0 ? (
        <EmptyState title={t('catalog.noResults')} />
      ) : (
      <div className={isFetching ? 'opacity-60 transition-opacity' : undefined}>
      <Table<AdminUser>
        keyField="id"
        data={items}
        columns={[
          { key: 'email', header: t('common.email') },
          { key: 'name', header: t('common.firstName'), render: (row) => fullName(row.firstName, row.lastName) },
          {
            key: 'tier',
            header: t('admin.userTier'),
            render: (row) => (
              <Select
                value={row.discountTierId ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  patchMutation.mutate({
                    id: row.id,
                    discountTierId: val === '' ? null : Number(val),
                  });
                }}
                className="min-w-[9rem] py-1.5"
              >
                <option value="">{t('admin.noTier')}</option>
                {tiers?.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.label} ({tier.code})
                  </option>
                ))}
              </Select>
            ),
          },
          {
            key: 'role',
            header: t('admin.role'),
            render: (row) => (
              <Select
                value={row.role}
                onChange={(e) => patchMutation.mutate({ id: row.id, role: e.target.value as Role })}
                className="min-w-[9rem] py-1.5"
              >
                {roles.map((r) => (
                  <option key={r} value={r}>{sq.roles[r]}</option>
                ))}
              </Select>
            ),
          },
          {
            key: 'warehouse',
            header: t('admin.assignWarehouse'),
            render: (row) =>
              row.role === 'OPERATOR' || row.role === 'SERVICE' ? (
                <Select
                  value={row.warehouseId ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    patchMutation.mutate({
                      id: row.id,
                      warehouseId: val === '' ? null : Number(val),
                    });
                  }}
                  className="min-w-[10rem] py-1.5"
                >
                  <option value="">{t('admin.noWarehouse')}</option>
                  {warehouses?.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <span className="text-muted">—</span>
              ),
          },
          {
            key: 'isActive',
            header: t('admin.active'),
            render: (row) => (
              <Button
                variant={row.isActive ? 'secondary' : 'danger'}
                size="sm"
                onClick={() => patchMutation.mutate({ id: row.id, isActive: !row.isActive })}
              >
                {row.isActive ? t('admin.active') : t('admin.inactive')}
              </Button>
            ),
          },
          {
            key: 'actions',
            header: t('common.actions'),
            render: (row) => (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => { setPasswordUser(row); setNewPassword(''); setPasswordError(''); }}>
                  {t('admin.resetPassword')}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={row.id === currentUserId}
                  onClick={async () => {
                    if (await confirm({ message: t('admin.userDeleteConfirm'), variant: 'danger' }))
                      deleteMutation.mutate(row.id);
                  }}
                >
                  {t('common.delete')}
                </Button>
              </div>
            ),
          },
        ]}
      />
      <div className="mt-4 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {data ? `${items.length} / ${data.total}` : null}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>←</Button>
          <Button variant="secondary" size="sm" disabled={!data || page * 20 >= data.total} onClick={() => setPage(page + 1)}>→</Button>
        </div>
      </div>
      </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('admin.createUser')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={isSubmitting || createMutation.isPending} onClick={handleSubmit(onCreateSubmit)}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <form className="space-y-3" noValidate>
          {formError ? (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">{formError}</p>
          ) : null}
          <Input label={t('common.email')} type="email" error={fieldError('email')} {...register('email', requiredRule)} />
          <Input label={t('common.password')} type="password" error={fieldError('password')} {...register('password', requiredRule)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label={t('common.firstName')} error={fieldError('firstName')} {...register('firstName', requiredRule)} />
            <Input label={t('common.lastName')} error={fieldError('lastName')} {...register('lastName', requiredRule)} />
          </div>
          <Input label={t('common.phone')} {...register('phone')} />
          <Select label={t('admin.role')} error={fieldError('role')} {...register('role', requiredRule)}>
            {roles.map((r) => (
              <option key={r} value={r}>{sq.roles[r]}</option>
            ))}
          </Select>
          <Select label={t('admin.userTier')} {...register('discountTierId')}>
            <option value="">{t('admin.noTier')}</option>
            {tiers?.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.label} ({tier.code})
              </option>
            ))}
          </Select>
          {showWarehouse ? (
            <Select label={t('admin.assignWarehouse')} {...register('warehouseId')}>
              <option value="">{t('admin.noWarehouse')}</option>
              {warehouses?.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </Select>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={!!passwordUser}
        onClose={() => setPasswordUser(null)}
        title={t('admin.resetPasswordTitle')}
        footer={
          <Button loading={passwordMutation.isPending} onClick={savePassword}>
            {t('common.save')}
          </Button>
        }
      >
        {passwordUser && (
          <div className="space-y-3">
            <p className="text-sm text-muted">{passwordUser.email}</p>
            <Input
              label={t('auth.newPassword')}
              type="password"
              value={newPassword}
              error={passwordError}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (passwordError) setPasswordError('');
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
