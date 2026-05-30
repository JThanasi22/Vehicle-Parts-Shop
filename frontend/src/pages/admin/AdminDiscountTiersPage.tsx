import { useEffect, useMemo, useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { filterTableRows } from '@/lib/tableFilters';

interface DiscountTier {
  id: number;
  code: string;
  label: string;
  percent: number;
  minYearlySpend: number;
}

interface VolumeBonusConfig {
  threshold: number;
  step: number;
  maxPercent: number;
  maxTotalPercent: number;
}

interface TierForm {
  code: string;
  label: string;
  percent: string;
  minYearlySpend: string;
}

interface VolumeBonusForm {
  threshold: string;
  step: string;
  maxPercent: string;
  maxTotalPercent: string;
}

export function AdminDiscountTiersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DiscountTier | null>(null);
  const [tierError, setTierError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const { data: tiers, isLoading } = useQuery({
    queryKey: ['admin-discount-tiers'],
    queryFn: async () => {
      const res = await api.get<DiscountTier[]>('/admin/discount-tiers');
      return res.data;
    },
  });

  const { data: config, isLoading: configLoading } = useQuery({
    queryKey: ['admin-discount-config'],
    queryFn: async () => {
      const res = await api.get<VolumeBonusConfig>('/admin/discount-config');
      return res.data;
    },
  });

  const tierForm = useValidatedForm<TierForm>();
  const bonusForm = useValidatedForm<VolumeBonusForm>();

  // Hydrate the volume-bonus form once its data arrives.
  useEffect(() => {
    if (config) {
      bonusForm.reset({
        threshold: String(config.threshold),
        step: String(config.step),
        maxPercent: String(config.maxPercent),
        maxTotalPercent: String(config.maxTotalPercent),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const saveTierMutation = useMutation({
    mutationFn: async (form: TierForm) => {
      const payload = {
        label: form.label,
        percent: Number(form.percent),
        minYearlySpend: Number(form.minYearlySpend),
      };
      if (editing) {
        const res = await api.patch<DiscountTier>(`/admin/discount-tiers/${editing.id}`, payload);
        return res.data;
      }
      const res = await api.post<DiscountTier>('/admin/discount-tiers', {
        ...payload,
        code: form.code,
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-discount-tiers'] });
      setModalOpen(false);
      setEditing(null);
      tierForm.reset();
    },
    onError: (err) => {
      setTierError(getErrorMessage(err, t('admin.tierCreateFailed')));
    },
  });

  const saveBonusMutation = useMutation({
    mutationFn: async (form: VolumeBonusForm) => {
      const res = await api.patch<VolumeBonusConfig>('/admin/discount-config', {
        threshold: Number(form.threshold),
        step: Number(form.step),
        maxPercent: Number(form.maxPercent),
        maxTotalPercent: Number(form.maxTotalPercent),
      });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-discount-config'] });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setTierError(null);
    tierForm.reset({ code: '', label: '', percent: '', minYearlySpend: '' });
    setModalOpen(true);
  };

  const openEdit = (tier: DiscountTier) => {
    setEditing(tier);
    setTierError(null);
    tierForm.reset({
      code: tier.code,
      label: tier.label,
      percent: String(tier.percent),
      minYearlySpend: String(tier.minYearlySpend),
    });
    setModalOpen(true);
  };

  const filteredTiers = useMemo(
    () =>
      filterTableRows(tiers ?? [], search, [
        (tier) => tier.code,
        (tier) => tier.label,
      ]),
    [tiers, search],
  );

  if (isLoading) return <Spinner />;

  return (
    <div className="space-y-8">
      <div>
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('admin.discountTiers')}</h1>
          <Button onClick={openCreate}>{t('admin.addTier')}</Button>
        </div>
        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('admin.tiersSearchPlaceholder')}
          hasFilters={Boolean(search.trim())}
          onReset={() => setSearch('')}
        />
        {filteredTiers.length === 0 ? (
          <EmptyState title={t('catalog.noResults')} />
        ) : (
        <Table<DiscountTier>
          keyField="id"
          data={filteredTiers}
          columns={[
            { key: 'code', header: t('admin.tierCode') },
            { key: 'label', header: t('admin.name') },
            { key: 'percent', header: t('admin.tierPercent'), render: (row) => `${row.percent}%` },
            {
              key: 'minYearlySpend',
              header: t('admin.minYearlySpend'),
              render: (row) => formatCurrency(row.minYearlySpend),
            },
            {
              key: 'actions',
              header: t('common.actions'),
              render: (row) => (
                <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>
                  {t('common.edit')}
                </Button>
              ),
            },
          ]}
        />
        )}
      </div>

      <Card title={t('admin.volumeBonus')} subtitle={t('admin.volumeBonusHint')}>
        {configLoading ? (
          <Spinner />
        ) : (
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={bonusForm.handleSubmit((d) => saveBonusMutation.mutate(d))}
          >
            <Input
              label={t('admin.volumeBonusThreshold')}
              type="number"
              step="0.01"
              error={bonusForm.fieldError('threshold')}
              {...bonusForm.register('threshold', bonusForm.requiredRule)}
            />
            <Input
              label={t('admin.volumeBonusStep')}
              type="number"
              step="0.01"
              error={bonusForm.fieldError('step')}
              {...bonusForm.register('step', bonusForm.requiredRule)}
            />
            <Input
              label={t('admin.volumeBonusMaxPercent')}
              type="number"
              step="0.01"
              error={bonusForm.fieldError('maxPercent')}
              {...bonusForm.register('maxPercent', bonusForm.requiredRule)}
            />
            <Input
              label={t('admin.maxTotalDiscount')}
              type="number"
              step="0.01"
              error={bonusForm.fieldError('maxTotalPercent')}
              {...bonusForm.register('maxTotalPercent', bonusForm.requiredRule)}
            />
            <div className="sm:col-span-2 flex items-center justify-end gap-3">
              {saveBonusMutation.isSuccess && !saveBonusMutation.isPending && (
                <span className="text-sm text-green-600 dark:text-green-400">
                  {t('admin.volumeBonusSaved')}
                </span>
              )}
              {saveBonusMutation.isError && (
                <span className="text-sm text-red-600 dark:text-red-400">
                  {t('admin.volumeBonusSaveFailed')}
                </span>
              )}
              <Button type="submit" loading={saveBonusMutation.isPending}>
                {t('common.save')}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('admin.editTier') : t('admin.createTier')}
        footer={
          <Button
            loading={tierForm.formState.isSubmitting || saveTierMutation.isPending}
            onClick={tierForm.handleSubmit((d) => saveTierMutation.mutate(d))}
          >
            {t('common.save')}
          </Button>
        }
      >
        <form className="space-y-3">
          {tierError && <p className="text-sm text-red-600 dark:text-red-400">{tierError}</p>}
          {!editing && (
            <Input
              label={t('admin.tierCode')}
              error={tierForm.fieldError('code')}
              {...tierForm.register('code', tierForm.requiredRule)}
            />
          )}
          <Input
            label={t('admin.name')}
            error={tierForm.fieldError('label')}
            {...tierForm.register('label', tierForm.requiredRule)}
          />
          <Input
            label={t('admin.tierPercent')}
            type="number"
            step="0.01"
            error={tierForm.fieldError('percent')}
            {...tierForm.register('percent', tierForm.requiredRule)}
          />
          <Input
            label={t('admin.minYearlySpend')}
            type="number"
            step="0.01"
            error={tierForm.fieldError('minYearlySpend')}
            {...tierForm.register('minYearlySpend', tierForm.requiredRule)}
          />
        </form>
      </Modal>
    </div>
  );
}
