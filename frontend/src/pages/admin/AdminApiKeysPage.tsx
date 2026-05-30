import { useEffect, useMemo, useRef, useState } from 'react';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Check, Copy, ExternalLink, KeyRound } from 'lucide-react';
import { clsx } from 'clsx';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import {
  API_SCOPES,
  PUBLIC_API_RATE_LIMIT,
  buildHealthExample,
  buildPartPriceExample,
  buildShippingExample,
  getPublicApiBaseUrl,
  getPublicApiDocsUrl,
} from '@/lib/publicApi';
import type { ApiKey } from '@/types/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table } from '@/components/ui/Table';
import { TableToolbar } from '@/components/ui/TableToolbar';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { filterTableRows } from '@/lib/tableFilters';

interface ApiKeyForm {
  label: string;
}

interface CopyButtonProps {
  text: string;
  label: string;
  className?: string;
}

function CopyButton({ text, label, className }: CopyButtonProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="secondary" size="sm" className={className} onClick={() => void handleCopy()}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? t('common.copied') : label}
    </Button>
  );
}

function scopeLabel(scopeId: string, t: (key: string) => string): string {
  const def = API_SCOPES.find((s) => s.id === scopeId);
  return def ? t(def.labelKey) : scopeId;
}

export function AdminApiKeysPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const baseUrl = getPublicApiBaseUrl();
  const docsUrl = getPublicApiDocsUrl();

  const [modalOpen, setModalOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [highlightKey, setHighlightKey] = useState(false);
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['parts.read']);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const createdKeyRef = useRef<HTMLDivElement>(null);

  const { data: keys, isLoading } = useQuery({
    queryKey: ['admin-api-keys'],
    queryFn: async () => {
      const res = await api.get<ApiKey[]>('/admin/api-keys');
      return res.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    fieldError,
    requiredRule,
    formState: { isSubmitting },
  } = useValidatedForm<ApiKeyForm>();

  const createMutation = useMutation({
    mutationFn: async (form: ApiKeyForm) => {
      const res = await api.post<{ id: number; label: string; scopes: string[]; key: string }>(
        '/admin/api-keys',
        { label: form.label, scopes: selectedScopes },
      );
      return res.data;
    },
    onSuccess: (data) => {
      setCreatedKey(data.key);
      void queryClient.invalidateQueries({ queryKey: ['admin-api-keys'] });
      reset();
      setModalOpen(false);
      setSelectedScopes(['parts.read']);
      setScopeError(null);
    },
  });

  useEffect(() => {
    if (!createdKey) return;

    setHighlightKey(true);
    const scrollTimer = window.setTimeout(() => {
      requestAnimationFrame(() => {
        createdKeyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }, 150);

    const highlightTimer = window.setTimeout(() => setHighlightKey(false), 3600);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(highlightTimer);
    };
  }, [createdKey]);

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/api-keys/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-api-keys'] });
    },
  });

  const filteredKeys = useMemo(() => {
    let rows = keys ?? [];
    if (activeFilter === 'active') rows = rows.filter((k) => k.isActive);
    if (activeFilter === 'inactive') rows = rows.filter((k) => !k.isActive);
    return filterTableRows(rows, search, [
      (k) => k.label,
      (k) => k.scopes.join(' '),
    ]);
  }, [keys, search, activeFilter]);

  const resetKeyFilters = () => {
    setSearch('');
    setActiveFilter('');
  };

  const toggleScope = (scopeId: string) => {
    setScopeError(null);
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId],
    );
  };

  const openCreateModal = () => {
    setCreatedKey(null);
    setSelectedScopes(['parts.read']);
    setScopeError(null);
    reset();
    setModalOpen(true);
  };

  const onCreate = handleSubmit((form) => {
    if (selectedScopes.length === 0) {
      setScopeError(t('admin.apiScopeRequired'));
      return;
    }
    createMutation.mutate(form);
  });

  const handleDelete = async (row: ApiKey) => {
    const ok = await confirm({
      title: t('common.confirmTitle'),
      message: t('admin.apiKeyDeleteConfirm'),
      variant: 'danger',
      confirmLabel: t('common.delete'),
    });
    if (ok) deleteMutation.mutate(row.id);
  };

  const instructionSteps = [
    t('admin.apiStep1'),
    t('admin.apiStep2'),
    t('admin.apiStep3'),
    t('admin.apiStep4'),
    t('admin.apiStep5'),
  ];

  const publicEndpoints = [
    { method: 'GET', path: '/health', descKey: 'admin.apiEndpointHealth', scope: null },
    ...API_SCOPES.flatMap((scope) =>
      scope.endpoints.map((ep) => ({
        method: ep.method,
        path: ep.path,
        descKey: ep.descKey,
        scope: scope.id,
      })),
    ),
  ];

  const curlExamples = [
    { label: t('admin.apiExampleHealth'), code: buildHealthExample() },
    { label: t('admin.apiExamplePartPrice'), code: buildPartPriceExample() },
    { label: t('admin.apiExampleShipping'), code: buildShippingExample() },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.apiKeys')}
        subtitle={t('admin.apiPageSubtitle')}
        icon={<KeyRound className="h-5 w-5" />}
        actions={<Button onClick={openCreateModal}>{t('admin.createApiKey')}</Button>}
      />

      <Card
        title={t('admin.apiInfoTitle')}
        icon={<BookOpen className="h-4 w-4" />}
        actions={
          <a
            href={docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300"
          >
            {t('admin.apiDocsLink')}
            <ExternalLink className="h-4 w-4" />
          </a>
        }
      >
        <p className="text-sm text-muted">{t('admin.apiInfoIntro')}</p>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{t('admin.apiBaseUrl')}</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2">
              <code className="rounded-lg bg-page px-2 py-1 font-mono text-sm text-fg">{baseUrl}</code>
              <CopyButton text={baseUrl} label={t('common.copy')} />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{t('admin.apiAuthHeader')}</dt>
            <dd className="mt-1">
              <code className="rounded-lg bg-page px-2 py-1 font-mono text-sm text-fg">
                {t('admin.apiAuthHeaderValue')}
              </code>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{t('admin.apiRateLimit')}</dt>
            <dd className="mt-1 text-sm text-fg">
              {t('admin.apiRateLimitValue').replace('{limit}', String(PUBLIC_API_RATE_LIMIT))}
            </dd>
          </div>
        </dl>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-fg">{t('admin.apiEndpointsTitle')}</h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-line">
            <table className="min-w-full text-sm">
              <thead className="bg-page text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">{t('admin.scopes')}</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Path</th>
                  <th className="px-4 py-3">{t('admin.name')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {publicEndpoints.map((ep) => (
                  <tr key={`${ep.method}-${ep.path}`}>
                    <td className="px-4 py-3">
                      {ep.scope ? (
                        <Badge variant="info">{scopeLabel(ep.scope, t)}</Badge>
                      ) : (
                        <Badge variant="neutral">—</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{ep.method}</td>
                    <td className="px-4 py-3 font-mono text-xs">{ep.path}</td>
                    <td className="px-4 py-3 text-muted">{t(ep.descKey)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-fg">{t('admin.apiInstructionsTitle')}</h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
            {instructionSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-fg">{t('admin.apiExamplesTitle')}</h3>
          <div className="mt-3 space-y-4">
            {curlExamples.map((example) => (
              <div key={example.label} className="rounded-xl border border-line bg-page p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-fg">{example.label}</span>
                  <CopyButton text={example.code} label={t('common.copy')} />
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-xs text-muted">
                  {example.code}
                </pre>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {createdKey && (
        <div
          ref={createdKeyRef}
          className={clsx(
            'scroll-mt-8 rounded-2xl ring-green-500 transition-shadow',
            highlightKey ? 'animate-highlight-success ring-4' : 'ring-2',
          )}
        >
          <Card className="border-green-200 bg-green-50 dark:border-green-500/30 dark:bg-green-500/10">
            <p className="text-sm text-green-800 dark:text-green-300">{t('admin.apiKeyCreated')}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <code className="rounded-lg bg-white/80 px-3 py-2 font-mono text-sm text-green-900 dark:bg-black/20 dark:text-green-100">
                {createdKey}
              </code>
              <CopyButton text={createdKey} label={t('admin.apiKeyPlaintext')} />
            </div>
          </Card>
        </div>
      )}

      <Card title={t('admin.apiKeysListTitle')}>
        <TableToolbar
          embedded
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('admin.apiKeysSearchPlaceholder')}
          hasFilters={Boolean(search.trim() || activeFilter)}
          onReset={resetKeyFilters}
        >
          <div className="lg:col-span-4">
            <Select
              label={t('admin.active')}
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
            >
              <option value="">{t('admin.allStatuses')}</option>
              <option value="active">{t('admin.active')}</option>
              <option value="inactive">{t('admin.inactive')}</option>
            </Select>
          </div>
        </TableToolbar>
        {filteredKeys.length === 0 ? (
          <EmptyState title={t('catalog.noResults')} />
        ) : (
        <Table<ApiKey>
          keyField="id"
          data={filteredKeys}
          columns={[
            { key: 'label', header: t('admin.name') },
            {
              key: 'scopes',
              header: t('admin.scopes'),
              render: (row) => (
                <div className="flex flex-wrap gap-1.5">
                  {row.scopes.map((scope) => (
                    <Badge key={scope} variant="info">
                      {scopeLabel(scope, t)}
                    </Badge>
                  ))}
                </div>
              ),
            },
            {
              key: 'isActive',
              header: t('admin.active'),
              render: (row) => (
                <Badge variant={row.isActive ? 'success' : 'neutral'}>
                  {row.isActive ? t('admin.active') : t('admin.inactive')}
                </Badge>
              ),
            },
            {
              key: 'createdAt',
              header: t('admin.apiKeyCreatedAt'),
              render: (row) => formatDateTime(row.createdAt),
            },
            {
              key: 'lastUsedAt',
              header: t('admin.apiKeyLastUsed'),
              render: (row) => (row.lastUsedAt ? formatDateTime(row.lastUsedAt) : t('admin.apiKeyNeverUsed')),
            },
            {
              key: 'actions',
              header: t('common.actions'),
              render: (row) => (
                <Button variant="danger" size="sm" onClick={() => void handleDelete(row)}>
                  {t('common.delete')}
                </Button>
              ),
            },
          ]}
        />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('admin.createApiKey')}
        footer={
          <Button loading={isSubmitting || createMutation.isPending} onClick={() => void onCreate()}>
            {t('common.create')}
          </Button>
        }
      >
        <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
          <Input label={t('admin.name')} error={fieldError('label')} {...register('label', requiredRule)} />

          <div>
            <p className="mb-3 text-sm font-medium text-fg">{t('admin.apiSelectScopes')}</p>
            <div className="space-y-3">
              {API_SCOPES.map((scope) => {
                const checked = selectedScopes.includes(scope.id);
                return (
                  <label
                    key={scope.id}
                    className={clsx(
                      'flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors',
                      checked
                        ? 'border-brand-300 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10'
                        : 'border-line hover:border-brand-200',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
                      checked={checked}
                      onChange={() => toggleScope(scope.id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-fg">
                        {t(scope.labelKey)}{' '}
                        <span className="font-mono text-xs text-muted">({scope.id})</span>
                      </span>
                      <span className="mt-0.5 block text-sm text-muted">{t(scope.descKey)}</span>
                      <span className="mt-2 block space-y-1">
                        {scope.endpoints.map((ep) => (
                          <span
                            key={`${scope.id}-${ep.path}`}
                            className="block font-mono text-xs text-muted"
                          >
                            {ep.method} {ep.path}
                          </span>
                        ))}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {scopeError && <p className="mt-2 text-sm text-red-600">{scopeError}</p>}
          </div>
        </form>
      </Modal>
    </div>
  );
}
