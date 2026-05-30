import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  LayoutDashboard,
  ShoppingBag,
  TrendingUp,
  Truck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { clsx } from 'clsx';
import { useI18n } from '@/features/i18n';
import { useIsOperator, useStaffRole } from '@/features/auth/store';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime, formatOrderStatus } from '@/lib/format';
import type { AdminDashboard } from '@/types/api';
import { OrderStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Spinner } from '@/components/ui/Spinner';

const STATUS_COLORS: Record<string, string> = {
  CREATED: '#94a3b8',
  PAID: '#0ea5e9',
  PREPARING: '#f59e0b',
  SHIPPED: '#2563eb',
  DELIVERED: '#22c55e',
  CANCELLED: '#ef4444',
  REFUNDED: '#f97316',
};

function stockBarPercent(quantity: number, minQty: number): number {
  const min = minQty > 0 ? minQty : 1;
  return Math.max(0, Math.min(100, Math.round((quantity / min) * 100)));
}

interface StatCardProps {
  label: string;
  value: string;
  icon: ReactNode;
  accent: string;
}

function StatCard({ label, value, icon, accent }: StatCardProps) {
  return (
    <Card bodyClassName="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-fg">{value}</p>
        </div>
        <div className={clsx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', accent)}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

function formatChartAxisDate(isoDate: string): string {
  const d = parseISO(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return format(d, 'dd/MM');
}

function formatChartTooltipDate(isoDate: string): string {
  const d = parseISO(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return format(d, 'dd/MM/yyyy');
}

function ChartTooltip({
  active,
  payload,
  valueLabel,
  formatValue,
}: {
  active?: boolean;
  payload?: Array<{ value: number; payload?: { date?: string } }>;
  valueLabel: string;
  formatValue?: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const dateLabel = point?.date ? formatChartTooltipDate(point.date) : '';
  const raw = payload[0].value;
  const display = formatValue ? formatValue(raw) : String(raw);
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-sm shadow-lift">
      {dateLabel && <p className="font-medium text-fg">{dateLabel}</p>}
      <p className="text-muted">
        {valueLabel}: <span className="font-medium text-fg">{display}</span>
      </p>
    </div>
  );
}

export function AdminDashboardPage() {
  const { t } = useI18n();
  const staffRole = useStaffRole();
  const isOperator = useIsOperator();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => {
      const res = await api.get<AdminDashboard>('/admin/stats/dashboard');
      return res.data;
    },
    enabled: staffRole !== 'SERVICE',
  });

  if (staffRole === 'SERVICE') {
    return <Navigate to="/admin/appointments" replace />;
  }

  if (isLoading) return <Spinner />;
  if (isError || !data) {
    return <EmptyState title={t('common.error')} actionLabel={t('common.retry')} onAction={() => refetch()} />;
  }

  const { stats, warehouseName, scopedToWarehouse, revenueTrend, ordersByStatus, recentOrders, lowStockItems } =
    data;

  const revenueChartData = revenueTrend;

  const statusChartData = ordersByStatus.map((item) => ({
    ...item,
    name: formatOrderStatus(item.status),
    fill: STATUS_COLORS[item.status] ?? '#64748b',
  }));

  const subtitle = scopedToWarehouse && warehouseName
    ? t('admin.dashboardWarehouseScope').replace('{name}', warehouseName)
    : t('admin.dashboardSubtitle');

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.dashboard')}
        subtitle={subtitle}
        icon={<LayoutDashboard className="h-5 w-5" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('admin.statsOrdersToday')}
          value={String(stats.ordersToday)}
          icon={<ShoppingBag className="h-5 w-5 text-sky-600" />}
          accent="bg-sky-100 dark:bg-sky-500/15"
        />
        <StatCard
          label={t('admin.statsRevenueToday')}
          value={formatCurrency(stats.revenueToday)}
          icon={<TrendingUp className="h-5 w-5 text-emerald-600" />}
          accent="bg-emerald-100 dark:bg-emerald-500/15"
        />
        <StatCard
          label={t('admin.statsLowStock')}
          value={String(stats.lowStockCount)}
          icon={<Boxes className="h-5 w-5 text-amber-600" />}
          accent="bg-amber-100 dark:bg-amber-500/15"
        />
        <StatCard
          label={t('admin.statsPendingShipments')}
          value={String(stats.pendingShipments)}
          icon={<Truck className="h-5 w-5 text-brand-600" />}
          accent="bg-brand-100 dark:bg-brand-500/15"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title={t('admin.dashboardRevenueChart')} className="xl:col-span-2">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-line) / 0.8)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatChartAxisDate}
                  tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `€${v}`}
                />
                <Tooltip
                  content={({ active, payload }) => (
                    <ChartTooltip
                      active={active}
                      payload={payload as Array<{ value: number; payload?: { date?: string } }>}
                      valueLabel={t('admin.dashboardChartRevenue')}
                      formatValue={formatCurrency}
                    />
                  )}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#revenueGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title={t('admin.dashboardOrdersChart')}>
          {statusChartData.length === 0 ? (
            <EmptyState title={t('admin.dashboardNoOrders')} />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number, name: string) => [value, name]}
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid rgb(var(--color-line))',
                      background: 'rgb(var(--color-card))',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
                {statusChartData.map((item) => (
                  <div key={item.status} className="flex items-center gap-1.5 text-xs text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.fill }} />
                    {item.name} ({item.count})
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card
          title={t('admin.dashboardRecentOrders')}
          actions={
            <Link to="/admin/orders">
              <Button variant="ghost" size="sm">
                {t('admin.dashboardViewAll')}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          }
        >
          {recentOrders.length === 0 ? (
            <EmptyState title={t('admin.dashboardNoOrders')} />
          ) : (
            <div className="divide-y divide-line">
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  to="/admin/orders"
                  className="flex items-center justify-between gap-4 py-3 transition-colors first:pt-0 last:pb-0 hover:text-brand-600"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-fg">{order.reference}</p>
                    <p className="truncate text-sm text-muted">
                      {order.customerName ?? '—'} · {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-semibold text-fg">{formatCurrency(order.total)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card
          title={t('admin.dashboardLowStock')}
          actions={
            <Link to="/admin/inventory">
              <Button variant="ghost" size="sm">
                {t('admin.dashboardViewAll')}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          }
        >
          {lowStockItems.length === 0 ? (
            <EmptyState title={t('admin.dashboardNoLowStock')} />
          ) : (
            <div className="space-y-3">
              {lowStockItems.map((item) => {
                const pct = stockBarPercent(item.quantity, item.minQty);
                return (
                  <div
                    key={`${item.warehouseId}-${item.partId}`}
                    className="rounded-xl border border-red-200 bg-red-50/50 p-3 dark:border-red-500/30 dark:bg-red-500/5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                          <p className="truncate font-medium text-fg">{item.name ?? item.sku ?? '—'}</p>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {item.sku}
                          {!isOperator && item.warehouseName ? ` · ${item.warehouseName}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-fg">
                          {item.quantity} / {item.minQty}
                        </p>
                        <p className="text-xs text-muted">{t('admin.quantity')}</p>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-red-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {!isOperator && (
        <Card title={t('admin.dashboardDailyOrders')}>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-line) / 0.8)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatChartAxisDate}
                  tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  content={({ active, payload }) => (
                    <ChartTooltip
                      active={active}
                      payload={payload as Array<{ value: number; payload?: { date?: string } }>}
                      valueLabel={t('admin.dashboardChartOrders')}
                    />
                  )}
                />
                <Bar dataKey="orders" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
