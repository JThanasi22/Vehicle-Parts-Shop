import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Mail } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, formatOrderStatus } from '@/lib/format';
import { getOrderArchiveAction, type KanbanOrderStatus } from '@/lib/orderWorkflow';
import type { Order } from '@/types/api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { OrderStatusBadge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { useConfirm } from '@/components/ui/ConfirmDialog';

const INVOICE_STATUSES = new Set(['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED']);

interface AdminOrderDetailModalProps {
  orderId: number | null;
  onClose: () => void;
  onStatusChange: (orderId: number, status: KanbanOrderStatus) => void;
  statusChanging: boolean;
}

export function AdminOrderDetailModal({
  orderId,
  onClose,
  onStatusChange,
  statusChanging,
}: AdminOrderDetailModalProps) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const open = orderId != null;

  useEffect(() => {
    setFeedback(null);
  }, [orderId]);

  const { data: order, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-order', orderId],
    queryFn: async () => {
      const res = await api.get<Order>(`/admin/orders/${orderId}`);
      return res.data;
    },
    enabled: open && orderId != null,
  });

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const regenerateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{
        ok: boolean;
        invoice: { number: string; pdfUrl: string; emailQueued: boolean };
      }>(`/admin/orders/${orderId}/invoice`, {}, { params: { force: 'true' } });
      return res.data;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ['admin-order', orderId] });
      setFeedback({
        type: 'success',
        message: data.invoice.emailQueued
          ? t('admin.invoiceRegeneratedWithEmail')
          : t('admin.invoiceRegeneratedNoEmail'),
      });
    },
    onError: (err) => {
      setFeedback({ type: 'error', message: getErrorMessage(err, t('admin.invoiceRegenerateFailed')) });
    },
  });

  const canInvoice = order != null && INVOICE_STATUSES.has(order.status);
  const archiveAction = order != null ? getOrderArchiveAction(order.status) : null;

  const handleArchiveAction = async () => {
    if (!order || !archiveAction || orderId == null) return;
    const isDelivered = archiveAction === 'DELIVERED';
    const confirmMessage = isDelivered
      ? `${t('admin.markDeliveredConfirm')}\n\n${order.reference}`
      : `${t('admin.markCancelledConfirm')}\n\n${order.reference}`;
    if (await confirm({ message: confirmMessage, variant: isDelivered ? 'success' : 'danger' })) {
      setFeedback(null);
      onStatusChange(orderId, archiveAction);
    }
  };

  const archiveLabel =
    archiveAction === 'DELIVERED' ? t('admin.markOrderDelivered') : t('admin.markOrderDiscarded');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={order?.reference ?? t('admin.orderDetailTitle')}
      wide
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          {archiveAction ? (
            <Button
              variant={archiveAction === 'DELIVERED' ? 'primary' : 'danger'}
              onClick={handleArchiveAction}
              disabled={statusChanging || regenerateMutation.isPending}
            >
              {archiveLabel}
            </Button>
          ) : null}
          {canInvoice ? (
            <Button
              onClick={() => {
                setFeedback(null);
                regenerateMutation.mutate();
              }}
              disabled={regenerateMutation.isPending || statusChanging}
            >
              {regenerateMutation.isPending ? t('admin.invoiceRegenerating') : t('admin.regenerateInvoice')}
            </Button>
          ) : null}
        </div>
      }
    >
      {isLoading ? (
        <Spinner />
      ) : isError || !order ? (
        <div className="text-center">
          <p className="text-sm text-muted">{t('common.error')}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <OrderStatusBadge status={order.status} />
            <span className="text-sm text-muted">{formatDate(order.createdAt)}</span>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t('orders.reference')}</dt>
              <dd className="font-mono font-medium text-fg">{order.reference}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('common.status')}</dt>
              <dd className="font-medium text-fg">{formatOrderStatus(order.status)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('common.totalLabel')}</dt>
              <dd className="text-lg font-semibold tabular-nums text-fg">{formatCurrency(order.total)}</dd>
            </div>
          </dl>

          <div className="rounded-xl border border-line bg-page p-4">
            <div className="mb-3 flex items-center gap-2 text-fg">
              <FileText className="h-5 w-5 text-brand-600" />
              <h3 className="font-semibold">{t('orders.invoice')}</h3>
            </div>
            {order.invoice ? (
              <div className="space-y-2 text-sm">
                <p className="text-muted">
                  {t('admin.invoiceNumber')}:{' '}
                  <span className="font-mono font-medium text-fg">{order.invoice.number}</span>
                </p>
                <a
                  href={order.invoice.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-brand-600 hover:underline"
                >
                  {t('orders.downloadInvoice')}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : (
              <p className="text-sm text-muted">{t('admin.noInvoiceYet')}</p>
            )}
            {!canInvoice ? (
              <p className="mt-3 text-xs text-muted">{t('admin.invoiceRequiresPaid')}</p>
            ) : (
              <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
                <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t('admin.regenerateInvoiceHint')}
              </p>
            )}
          </div>

          {feedback ? (
            <p
              className={
                feedback.type === 'success'
                  ? 'rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200'
                  : 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
              }
              role="status"
            >
              {feedback.message}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
