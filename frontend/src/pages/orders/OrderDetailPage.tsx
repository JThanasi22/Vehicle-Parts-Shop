import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Download, Package, Truck } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import type { Order, OrderItem } from '@/types/api';
import { OrderPaymentPanel, type PaymentMethod } from '@/components/OrderPaymentPanel';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Table } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { OrderStatusBadge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { useConfirm } from '@/components/ui/ConfirmDialog';

export function OrderDetailPage() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const paymentRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const fromCheckout = Boolean((location.state as { fromCheckout?: boolean } | null)?.fromCheckout);

  const { data: order, isLoading, isError, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => {
      const res = await api.get<Order>(`/orders/${id}`);
      return res.data;
    },
    enabled: !!id,
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<Order>(`/orders/${id}/cancel`);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['order', id] });
    },
  });

  const hasSucceededPayment = order?.payments?.some((p) => p.status === 'SUCCEEDED') ?? false;
  const cashOnPickupPending =
    order?.payments?.some((p) => p.provider === 'cash_on_pickup' && p.status === 'PENDING') ?? false;
  const stripePaymentPending =
    order?.payments?.some((p) => p.provider === 'stripe' && p.status === 'PENDING') ?? false;
  const needsPayment =
    order?.status === 'CREATED' && !hasSucceededPayment && !cashOnPickupPending;

  const stripePaymentSucceeded =
    order?.payments?.some((p) => p.provider === 'stripe' && p.status === 'SUCCEEDED') ?? false;

  useEffect(() => {
    if (!id || !stripePaymentPending) return;
    if (order?.status !== 'CREATED') return;
    let cancelled = false;
    void api.post(`/orders/${id}/confirm-pay`).then(
      () => {
        if (!cancelled) void queryClient.invalidateQueries({ queryKey: ['order', id] });
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [id, order?.status, stripePaymentPending, queryClient]);

  useEffect(() => {
    if (!id || order?.status !== 'PAID' || order.invoice || !stripePaymentSucceeded) return;
    let cancelled = false;
    void api.post(`/orders/${id}/confirm-pay`).then(
      () => {
        if (!cancelled) void queryClient.invalidateQueries({ queryKey: ['order', id] });
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [id, order?.status, order?.invoice, stripePaymentSucceeded, queryClient]);

  useEffect(() => {
    if (!fromCheckout || !order || !needsPayment) return;
    const el = paymentRef.current;
    if (!el) return;
    requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [fromCheckout, needsPayment, order?.id]);

  const handlePaymentComplete = (reference: string, paymentMethod: PaymentMethod) => {
    navigate('/orders/confirmed', { state: { reference, paymentMethod }, replace: true });
  };

  if (isLoading) return <Spinner />;
  if (isError || !order) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  const canCancel = order.status === 'CREATED' || order.status === 'PAID';

  return (
    <div>
      <Link to="/orders" className="mb-4 inline-flex items-center gap-1 text-sm text-brand-600 hover:underline">
        <ChevronLeft className="h-4 w-4" />
        {t('common.back')}
      </Link>
      <PageHeader
        title={t('orders.detailTitle')}
        subtitle={order.reference}
        actions={
          canCancel ? (
            <Button
              variant="danger"
              size="sm"
              loading={cancelMutation.isPending}
              onClick={async () => {
                if (await confirm({ message: t('orders.cancelConfirm'), variant: 'danger' })) {
                  cancelMutation.mutate();
                }
              }}
            >
              {t('orders.cancel')}
            </Button>
          ) : undefined
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card icon={<Package className="h-5 w-5" />} title={t('orders.reference')}>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t('orders.reference')}</dt>
              <dd className="font-medium text-fg">{order.reference}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t('common.status')}</dt>
              <dd><OrderStatusBadge status={order.status} /></dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{t('common.date')}</dt>
              <dd className="text-fg">{formatDateTime(order.createdAt)}</dd>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-3">
              <dt className="text-muted">{t('common.totalLabel')}</dt>
              <dd className="text-base font-bold text-fg">{formatCurrency(order.total)}</dd>
            </div>
          </dl>
        </Card>
        {order.shipment && (
          <Card icon={<Truck className="h-5 w-5" />} title={t('orders.shipment')}>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">{t('orders.carrier')}</dt>
                <dd className="text-fg">{order.shipment.carrier}</dd>
              </div>
              {order.shipment.trackingNo && (
                <div className="flex items-center justify-between">
                  <dt className="text-muted">{t('orders.tracking')}</dt>
                  <dd className="font-mono text-fg">{order.shipment.trackingNo}</dd>
                </div>
              )}
            </dl>
          </Card>
        )}
      </div>
      {order.items && order.items.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-4 text-lg font-semibold text-fg">{t('orders.items')}</h2>
          <Table<OrderItem>
            keyField="id"
            data={order.items}
            columns={[
              { key: 'name', header: t('admin.name'), render: (row) => row.part?.name ?? `#${row.partId}` },
              { key: 'quantity', header: t('common.quantity') },
              { key: 'unitPrice', header: t('common.price'), render: (row) => formatCurrency(row.unitPrice) },
              { key: 'lineTotal', header: t('common.totalLabel'), render: (row) => formatCurrency(row.lineTotal) },
            ]}
          />
        </div>
      )}
      {order.invoice && (
        <Card className="mt-6" title={t('orders.invoice')}>
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-fg">{order.invoice.number}</p>
            <a href={order.invoice.pdfUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm">
                <Download className="h-4 w-4" />
                {t('orders.downloadInvoice')}
              </Button>
            </a>
          </div>
        </Card>
      )}
      {(needsPayment || cashOnPickupPending) && (
        <div ref={paymentRef} className="mt-6">
          <OrderPaymentPanel
            orderId={order.id}
            orderReference={order.reference}
            cashOnPickupPending={cashOnPickupPending}
            showMethodChoice={needsPayment}
            onComplete={handlePaymentComplete}
          />
        </div>
      )}
    </div>
  );
}
