import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import type { ApiKey } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';
import { Card } from '@/components/ui/Card';

interface ApiKeyForm {
  label: string;
  scopes: string;
}

export function AdminApiKeysPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);

  const { data: keys, isLoading } = useQuery({
    queryKey: ['admin-api-keys'],
    queryFn: async () => {
      const res = await api.get<ApiKey[]>('/admin/api-keys');
      return res.data;
    },
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<ApiKeyForm>();

  const createMutation = useMutation({
    mutationFn: async (form: ApiKeyForm) => {
      const res = await api.post<{ key: ApiKey; plaintext: string }>('/admin/api-keys', {
        label: form.label,
        scopes: form.scopes.split(',').map((s) => s.trim()).filter(Boolean),
      });
      return res.data;
    },
    onSuccess: (data) => {
      setCreatedKey(data.plaintext);
      void queryClient.invalidateQueries({ queryKey: ['admin-api-keys'] });
      reset();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/api-keys/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-api-keys'] });
    },
  });

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('admin.apiKeys')}</h1>
        <Button onClick={() => { setCreatedKey(null); setModalOpen(true); }}>{t('admin.createApiKey')}</Button>
      </div>
      {createdKey && (
        <Card className="mb-4 border-green-200 bg-green-50">
          <p className="text-sm text-green-800">{t('admin.apiKeyCreated')}</p>
          <p className="mt-2 font-mono text-sm">{createdKey}</p>
        </Card>
      )}
      <Table<ApiKey>
        keyField="id"
        data={keys ?? []}
        columns={[
          { key: 'label', header: t('admin.name') },
          { key: 'scopes', header: t('admin.scopes'), render: (row) => row.scopes.join(', ') },
          { key: 'isActive', header: t('admin.active'), render: (row) => row.isActive ? t('admin.active') : t('admin.inactive') },
          { key: 'actions', header: t('common.actions'), render: (row) => (
            <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate(row.id)}>{t('common.delete')}</Button>
          )},
        ]}
      />
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('admin.createApiKey')}
        footer={
          <Button loading={isSubmitting || createMutation.isPending} onClick={handleSubmit((d) => createMutation.mutate(d))}>
            {t('common.create')}
          </Button>
        }
      >
        <form className="space-y-3">
          <Input label={t('admin.name')} {...register('label', { required: true })} />
          <Input label={t('admin.scopes')} placeholder="parts.read, shipping.read" {...register('scopes', { required: true })} />
        </form>
      </Modal>
    </div>
  );
}
