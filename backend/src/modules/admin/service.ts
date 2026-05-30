import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { COLLECTIONS, getDb } from '../../db/client.js';
import { env } from '../../config/env.js';
import { nextId } from '../../lib/reference.js';
import { slugifyName } from '../../lib/slug.js';
import { listCategories } from '../catalog/service.js';
import { decimalToCents, toApiMoney } from '../../lib/money.js';
import { parsePagination, skipLimit } from '../../lib/pagination.js';
import { writeAuditLog } from '../../lib/audit.js';
import { AppError } from '../../types/index.js';
import { ensureInvoiceForPaidOrder } from '../invoices/service.js';
import { enqueueSendOrderStatusEmail } from '../../jobs/sendOrderStatusEmail.js';
import { logger } from '../../config/logger.js';
import { assertOrderStatusTransition } from '../orders/statusWorkflow.js';
import { recordOrderPaid, updateOrderStatus } from '../orders/service.js';
import type { OrderStatus, Role } from '../../types/index.js';

const PAID_ORDER_STATUSES = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];
const DEFAULT_PART_MIN_QTY = 5;

function partMinQty(doc: Record<string, unknown>): number {
  const value = doc.min_qty;
  return typeof value === 'number' && value >= 0 ? value : DEFAULT_PART_MIN_QTY;
}

// Matches inventory UI critical (red): quantity at or below the configured minimum.
function inventoryCriticalStockFilter(): Record<string, unknown> {
  return {
    $expr: {
      $lte: [
        '$quantity',
        { $max: [{ $ifNull: ['$min_qty', DEFAULT_PART_MIN_QTY] }, 1] },
      ],
    },
  };
}

export async function getStatsOverview(actor?: OrderActor) {
  const db = getDb();
  const warehouseScope = await operatorWarehouseFilter(actor);
  const orderFilter = warehouseScope !== null ? { warehouse_id: warehouseScope } : {};
  const inventoryFilter: Record<string, unknown> = inventoryCriticalStockFilter();
  if (warehouseScope !== null) inventoryFilter.warehouse_id = warehouseScope;

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [ordersToday, revenueAgg, lowStockCount, pendingShipments] = await Promise.all([
    db.collection(COLLECTIONS.orders).countDocuments({
      ...orderFilter,
      created_at: { $gte: todayStart },
    }),
    db
      .collection(COLLECTIONS.orders)
      .aggregate([
        {
          $match: {
            ...orderFilter,
            status: { $in: PAID_ORDER_STATUSES },
            $or: [
              { paid_at: { $gte: todayStart } },
              {
                paid_at: { $exists: false },
                updated_at: { $gte: todayStart },
              },
            ],
          },
        },
        { $group: { _id: null, total: { $sum: '$total_cents' } } },
      ])
      .toArray(),
    db.collection(COLLECTIONS.inventory).countDocuments(inventoryFilter),
    countPendingShipments(warehouseScope),
  ]);

  return {
    ordersToday,
    revenueToday: toApiMoney((revenueAgg[0]?.total as number) ?? 0),
    lowStockCount,
    pendingShipments,
  };
}

async function countPendingShipments(warehouseScope: number | null): Promise<number> {
  const db = getDb();
  const filter: Record<string, unknown> = {
    status: { $in: ['PAID', 'PREPARING', 'SHIPPED'] },
  };
  if (warehouseScope !== null) filter.warehouse_id = warehouseScope;
  return db.collection(COLLECTIONS.orders).countDocuments(filter);
}

export async function getDashboardData(actor?: OrderActor) {
  const db = getDb();
  const warehouseScope = await operatorWarehouseFilter(actor);
  const orderFilter = warehouseScope !== null ? { warehouse_id: warehouseScope } : {};

  let warehouseName: string | null = null;
  if (warehouseScope !== null && warehouseScope > 0) {
    const warehouse = await db.collection(COLLECTIONS.warehouses).findOne({ id: warehouseScope });
    warehouseName = warehouse ? (warehouse.name as string) : null;
  }

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const trendStart = new Date(todayStart);
  trendStart.setUTCDate(trendStart.getUTCDate() - 6);

  const inventoryFilter: Record<string, unknown> = inventoryCriticalStockFilter();
  if (warehouseScope !== null) inventoryFilter.warehouse_id = warehouseScope;

  const [
    stats,
    trendRows,
    statusRows,
    recentOrderDocs,
    lowStockRows,
    warehouseRows,
  ] = await Promise.all([
    getStatsOverview(actor),
    db
      .collection(COLLECTIONS.orders)
      .aggregate([
        {
          $match: {
            ...orderFilter,
            status: { $in: PAID_ORDER_STATUSES },
            $or: [
              { paid_at: { $gte: trendStart } },
              { paid_at: { $exists: false }, updated_at: { $gte: trendStart } },
            ],
          },
        },
        {
          $project: {
            day: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: { $ifNull: ['$paid_at', '$updated_at'] },
              },
            },
            total_cents: 1,
          },
        },
        {
          $group: {
            _id: '$day',
            revenueCents: { $sum: '$total_cents' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    db
      .collection(COLLECTIONS.orders)
      .aggregate([
        {
          $match: {
            ...orderFilter,
            status: { $nin: ['CANCELLED', 'REFUNDED'] },
          },
        },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ])
      .toArray(),
    db
      .collection(COLLECTIONS.orders)
      .find(orderFilter)
      .sort({ created_at: -1 })
      .limit(6)
      .toArray(),
    db
      .collection(COLLECTIONS.inventory)
      .find(inventoryFilter)
      .sort({ quantity: 1 })
      .limit(5)
      .toArray(),
    warehouseScope === null
      ? db.collection(COLLECTIONS.warehouses).find().project({ id: 1, name: 1, code: 1 }).toArray()
      : Promise.resolve([]),
  ]);

  const trendMap = new Map(
    trendRows.map((row) => [
      row._id as string,
      { revenueCents: row.revenueCents as number, orders: row.orders as number },
    ]),
  );
  const revenueTrend = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(trendStart);
    day.setUTCDate(trendStart.getUTCDate() + index);
    const key = day.toISOString().slice(0, 10);
    const row = trendMap.get(key);
    return {
      date: key,
      revenue: toApiMoney(row?.revenueCents ?? 0),
      orders: row?.orders ?? 0,
    };
  });

  const ordersByStatus = statusRows.map((row) => ({
    status: row._id as string,
    count: row.count as number,
  }));

  const userIds = [...new Set(recentOrderDocs.map((o) => o.user_id as number))];
  const users =
    userIds.length > 0
      ? await db
          .collection(COLLECTIONS.users)
          .find({ id: { $in: userIds } })
          .project({ id: 1, email: 1, first_name: 1, last_name: 1 })
          .toArray()
      : [];
  const userMap = new Map(users.map((u) => [u.id as number, u]));

  const recentOrders = recentOrderDocs.map((o) => {
    const user = userMap.get(o.user_id as number);
    const firstName = (user?.first_name as string | null) ?? null;
    const lastName = (user?.last_name as string | null) ?? null;
    return {
      id: o.id,
      reference: o.reference,
      status: o.status,
      total: toApiMoney(o.total_cents as number),
      createdAt: (o.created_at as Date).toISOString(),
      customerName: [firstName, lastName].filter(Boolean).join(' ') || null,
    };
  });

  const lowStockPartIds = [...new Set(lowStockRows.map((r) => r.part_id as number))];
  const lowStockWarehouseIds = [...new Set(lowStockRows.map((r) => r.warehouse_id as number))];
  const [lowStockParts, lowStockWarehouses] = await Promise.all([
    lowStockPartIds.length
      ? db.collection(COLLECTIONS.parts).find({ id: { $in: lowStockPartIds } }).toArray()
      : Promise.resolve([]),
    lowStockWarehouseIds.length
      ? db
          .collection(COLLECTIONS.warehouses)
          .find({ id: { $in: lowStockWarehouseIds } })
          .project({ id: 1, name: 1, code: 1 })
          .toArray()
      : Promise.resolve([]),
  ]);
  const partMap = new Map(lowStockParts.map((p) => [p.id as number, p] as const));
  const warehouseMap = new Map<number, Record<string, unknown>>();
  for (const w of [...warehouseRows, ...lowStockWarehouses]) {
    warehouseMap.set(w.id as number, w);
  }

  const lowStockItems = lowStockRows.map((row) => {
    const part = partMap.get(row.part_id as number);
    const warehouse = warehouseMap.get(row.warehouse_id as number);
    return {
      partId: row.part_id as number,
      sku: (part?.sku as string | undefined) ?? null,
      name: (part?.name as string | undefined) ?? null,
      quantity: row.quantity as number,
      minQty: row.min_qty as number,
      warehouseId: row.warehouse_id as number,
      warehouseName: warehouse ? (warehouse.name as string) : null,
    };
  });

  return {
    stats,
    warehouseName,
    scopedToWarehouse: warehouseScope !== null,
    revenueTrend,
    ordersByStatus,
    recentOrders,
    lowStockItems,
  };
}

export type OrderActor = { id: number; role: Role };

// Operators are scoped to their assigned warehouse; admins/service staff see all.
async function operatorWarehouseFilter(actor?: OrderActor): Promise<number | null> {
  if (!actor || actor.role !== 'OPERATOR') return null;
  const db = getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ id: actor.id });
  // Unassigned operator → sentinel that matches no warehouse.
  return (user?.warehouse_id as number | null) ?? -1;
}

export async function getAdminOrderDetail(orderId: number, actor?: OrderActor) {
  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  const warehouseScope = await operatorWarehouseFilter(actor);
  if (warehouseScope !== null && order.warehouse_id !== warehouseScope) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  const { getOrder } = await import('../orders/service.js');
  return getOrder(order.user_id as number, orderId, true);
}

export async function listAdminOrders(
  query: { page?: number; pageSize?: number; status?: string; q?: string },
  actor?: OrderActor,
) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  const warehouseScope = await operatorWarehouseFilter(actor);
  if (warehouseScope !== null) filter.warehouse_id = warehouseScope;

  if (query.q) {
    const regex = { $regex: query.q, $options: 'i' };
    const matchingUsers = await db
      .collection(COLLECTIONS.users)
      .find({
        $or: [{ email: regex }, { first_name: regex }, { last_name: regex }],
      })
      .project({ id: 1 })
      .toArray();
    const userIds = matchingUsers.map((u) => u.id as number);
    const searchOr: Record<string, unknown>[] = [{ reference: regex }];
    if (userIds.length > 0) searchOr.push({ user_id: { $in: userIds } });
    if (filter.$and) {
      (filter.$and as Record<string, unknown>[]).push({ $or: searchOr });
    } else if (Object.keys(filter).length > 0) {
      const base = { ...filter };
      Object.keys(filter).forEach((k) => delete filter[k]);
      filter.$and = [base, { $or: searchOr }];
    } else {
      filter.$or = searchOr;
    }
  }

  const total = await db.collection(COLLECTIONS.orders).countDocuments(filter);
  const orders = await db
    .collection(COLLECTIONS.orders)
    .find(filter)
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const userIds = [...new Set(orders.map((o) => o.user_id as number))];
  const users =
    userIds.length > 0
      ? await db
          .collection(COLLECTIONS.users)
          .find({ id: { $in: userIds } })
          .project({ id: 1, email: 1, first_name: 1, last_name: 1 })
          .toArray()
      : [];
  const userMap = new Map(users.map((u) => [u.id as number, u]));

  const items = orders.map((o) => {
    const user = userMap.get(o.user_id as number);
    const firstName = (user?.first_name as string | null) ?? null;
    const lastName = (user?.last_name as string | null) ?? null;
    return {
      id: o.id,
      reference: o.reference,
      userId: o.user_id,
      total: toApiMoney(o.total_cents as number),
      status: o.status,
      createdAt: (o.created_at as Date).toISOString(),
      customerEmail: (user?.email as string | undefined) ?? null,
      customerName: [firstName, lastName].filter(Boolean).join(' ') || null,
    };
  });

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function patchOrderStatus(
  orderId: number,
  status: OrderStatus,
  actorUserId?: number,
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  const previousStatus = existing.status as OrderStatus;
  if (previousStatus === status) {
    return updateOrderStatus(orderId, status);
  }

  assertOrderStatusTransition(previousStatus, status);

  const wasPaid = (PAID_ORDER_STATUSES as readonly string[]).includes(previousStatus);

  if (status === 'PAID') {
    await recordOrderPaid(orderId);
  }
  const order = await updateOrderStatus(orderId, status);
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'ORDER_STATUS_CHANGED',
    entity: 'orders',
    entityId: String(orderId),
    metadata: { status, previousStatus },
  });

  if (status === 'PAID' && !wasPaid) {
    try {
      await ensureInvoiceForPaidOrder(orderId);
    } catch (err) {
      logger.error({ err, orderId }, 'Failed to create invoice after marking order paid');
    }
  } else {
    try {
      await enqueueSendOrderStatusEmail(orderId, previousStatus, status);
    } catch (err) {
      logger.error({ err, orderId, status }, 'Failed to enqueue order status email job');
    }
  }

  return order;
}

export async function listUsers(query: {
  page?: number;
  pageSize?: number;
  q?: string;
  role?: Role;
  isActive?: boolean;
}) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const filter: Record<string, unknown> = {};
  if (query.q) {
    const regex = { $regex: query.q, $options: 'i' };
    filter.$or = [
      { email: regex },
      { first_name: regex },
      { last_name: regex },
      { phone: regex },
    ];
  }
  if (query.role) filter.role = query.role;
  if (query.isActive !== undefined) filter.is_active = query.isActive;

  const total = await db.collection(COLLECTIONS.users).countDocuments(filter);
  const users = await db
    .collection(COLLECTIONS.users)
    .find(filter)
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const profiles = await db
    .collection(COLLECTIONS.customer_profiles)
    .find({ user_id: { $in: users.map((u) => u.id) } })
    .toArray();
  const profileMap = new Map(profiles.map((p) => [p.user_id as number, p]));

  const tierIds = [
    ...new Set(
      profiles
        .map((p) => p.discount_tier_id as number | null)
        .filter((id): id is number => id != null),
    ),
  ];
  const tiers =
    tierIds.length > 0
      ? await db.collection(COLLECTIONS.discount_tiers).find({ id: { $in: tierIds } }).toArray()
      : [];
  const tierMap = new Map(tiers.map((t) => [t.id as number, t]));

  const warehouseIds = [
    ...new Set(
      users
        .map((u) => u.warehouse_id as number | null)
        .filter((id): id is number => id != null),
    ),
  ];
  const warehouses =
    warehouseIds.length > 0
      ? await db.collection(COLLECTIONS.warehouses).find({ id: { $in: warehouseIds } }).toArray()
      : [];
  const warehouseMap = new Map(warehouses.map((w) => [w.id as number, w]));

  const items = users.map((u) => {
    const profile = profileMap.get(u.id as number);
    const tier =
      profile?.discount_tier_id != null ? tierMap.get(profile.discount_tier_id as number) : null;
    const warehouse =
      u.warehouse_id != null ? warehouseMap.get(u.warehouse_id as number) : null;
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      firstName: u.first_name,
      lastName: u.last_name,
      phone: u.phone,
      isActive: u.is_active,
      createdAt: (u.created_at as Date).toISOString(),
      discountTierId: (profile?.discount_tier_id as number | null) ?? null,
      discountTierLabel: tier ? (tier.label as string) : null,
      totalSpent: profile ? toApiMoney(profile.total_spent_cents as number) : 0,
      warehouseId: (u.warehouse_id as number | null) ?? null,
      warehouseName: warehouse ? (warehouse.name as string) : null,
    };
  });

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

async function adminUserDto(user: Record<string, unknown>) {
  const db = getDb();
  const userId = user.id as number;
  const profile = await db.collection(COLLECTIONS.customer_profiles).findOne({ user_id: userId });
  let tierLabel: string | null = null;
  if (profile?.discount_tier_id) {
    const tier = await db.collection(COLLECTIONS.discount_tiers).findOne({
      id: profile.discount_tier_id,
    });
    tierLabel = tier ? (tier.label as string) : null;
  }
  let warehouseName: string | null = null;
  if (user.warehouse_id != null) {
    const warehouse = await db
      .collection(COLLECTIONS.warehouses)
      .findOne({ id: user.warehouse_id });
    warehouseName = warehouse ? (warehouse.name as string) : null;
  }
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    firstName: user.first_name,
    lastName: user.last_name,
    phone: user.phone,
    isActive: user.is_active,
    createdAt: (user.created_at as Date).toISOString(),
    discountTierId: (profile?.discount_tier_id as number | null) ?? null,
    discountTierLabel: tierLabel,
    totalSpent: profile ? toApiMoney(profile.total_spent_cents as number) : 0,
    warehouseId: (user.warehouse_id as number | null) ?? null,
    warehouseName,
  };
}

export async function createUser(
  input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role?: Role;
    discountTierId?: number | null;
    warehouseId?: number | null;
  },
  actorUserId?: number,
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.users).findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email already registered');
  }

  if (input.warehouseId != null) {
    const warehouse = await db
      .collection(COLLECTIONS.warehouses)
      .findOne({ id: input.warehouseId });
    if (!warehouse) {
      throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
    }
  }

  if (input.discountTierId != null) {
    const tier = await db
      .collection(COLLECTIONS.discount_tiers)
      .findOne({ id: input.discountTierId });
    if (!tier) {
      throw new AppError(404, 'NOT_FOUND', 'Discount tier not found');
    }
  }

  const id = await nextId('users');
  const now = new Date();
  const role = input.role ?? 'CUSTOMER';
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_COST);

  const userDoc = {
    id,
    email: input.email,
    password_hash: passwordHash,
    role,
    first_name: input.firstName,
    last_name: input.lastName,
    phone: input.phone ?? null,
    is_active: true,
    warehouse_id: input.warehouseId ?? null,
    created_at: now,
    updated_at: now,
  };

  await db.collection(COLLECTIONS.users).insertOne(userDoc);
  await db.collection(COLLECTIONS.customer_profiles).insertOne({
    user_id: id,
    tax_id: null,
    discount_tier_id: input.discountTierId ?? null,
    total_spent_cents: 0,
    notes: null,
  });

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'USER_CREATED_BY_ADMIN',
    entity: 'users',
    entityId: String(id),
    metadata: { email: input.email, role },
  });

  return adminUserDto(userDoc);
}

export async function deleteUser(userId: number, actorUserId?: number): Promise<void> {
  const db = getDb();
  if (actorUserId != null && userId === actorUserId) {
    throw new AppError(409, 'CANNOT_DELETE_SELF', 'Cannot delete your own account');
  }

  const user = await db.collection(COLLECTIONS.users).findOne({ id: userId });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (user.role === 'ADMIN' && user.is_active) {
    const adminCount = await db.collection(COLLECTIONS.users).countDocuments({
      role: 'ADMIN',
      is_active: true,
    });
    if (adminCount <= 1) {
      throw new AppError(409, 'LAST_ADMIN', 'Cannot delete the last active admin');
    }
  }

  const orderCount = await db.collection(COLLECTIONS.orders).countDocuments({ user_id: userId });
  if (orderCount > 0) {
    throw new AppError(409, 'USER_HAS_ORDERS', 'Cannot delete a user who has orders');
  }

  const appointmentCount = await db
    .collection(COLLECTIONS.appointments)
    .countDocuments({ user_id: userId });
  if (appointmentCount > 0) {
    throw new AppError(409, 'USER_HAS_APPOINTMENTS', 'Cannot delete a user who has appointments');
  }

  await Promise.all([
    db.collection(COLLECTIONS.refresh_tokens).deleteMany({ user_id: userId }),
    db.collection(COLLECTIONS.password_reset_tokens).deleteMany({ user_id: userId }),
    db.collection(COLLECTIONS.customer_profiles).deleteMany({ user_id: userId }),
    db.collection(COLLECTIONS.addresses).deleteMany({ user_id: userId }),
    db.collection(COLLECTIONS.vehicles).deleteMany({ user_id: userId }),
    db.collection(COLLECTIONS.api_keys).deleteMany({ owner_user_id: userId }),
  ]);
  await db.collection(COLLECTIONS.users).deleteOne({ id: userId });

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'USER_DELETED',
    entity: 'users',
    entityId: String(userId),
    metadata: { email: user.email },
  });
}

export async function patchUser(
  userId: number,
  input: Partial<{
    role: Role;
    isActive: boolean;
    firstName: string;
    lastName: string;
    phone: string;
    password: string;
    discountTierId: number | null;
    warehouseId: number | null;
  }>,
  actorUserId?: number,
) {
  const db = getDb();
  const update: Record<string, unknown> = { updated_at: new Date() };
  if (input.role !== undefined) update.role = input.role;
  if (input.isActive !== undefined) update.is_active = input.isActive;
  if (input.firstName !== undefined) update.first_name = input.firstName;
  if (input.lastName !== undefined) update.last_name = input.lastName;
  if (input.phone !== undefined) update.phone = input.phone;

  if (input.warehouseId !== undefined) {
    if (input.warehouseId !== null) {
      const warehouse = await db
        .collection(COLLECTIONS.warehouses)
        .findOne({ id: input.warehouseId });
      if (!warehouse) {
        throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
      }
    }
    update.warehouse_id = input.warehouseId;
  }

  if (input.password !== undefined) {
    update.password_hash = await bcrypt.hash(input.password, env.BCRYPT_COST);
    await db.collection(COLLECTIONS.refresh_tokens).deleteMany({ user_id: userId });
  }

  const result = await db.collection(COLLECTIONS.users).findOneAndUpdate(
    { id: userId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (input.discountTierId !== undefined) {
    const profileUpdate: Record<string, unknown> = { discount_tier_id: input.discountTierId };
    const existingProfile = await db.collection(COLLECTIONS.customer_profiles).findOne({
      user_id: userId,
    });
    if (existingProfile) {
      await db.collection(COLLECTIONS.customer_profiles).updateOne(
        { user_id: userId },
        { $set: profileUpdate },
      );
    } else {
      await db.collection(COLLECTIONS.customer_profiles).insertOne({
        user_id: userId,
        tax_id: null,
        discount_tier_id: input.discountTierId,
        total_spent_cents: 0,
        notes: null,
      });
    }
  }

  const auditFields = Object.keys(input).filter((k) => k !== 'password');
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: input.password ? 'USER_PASSWORD_RESET_BY_ADMIN' : 'USER_UPDATED',
    entity: 'users',
    entityId: String(userId),
    metadata: {
      fields: auditFields,
      ...(input.discountTierId !== undefined ? { discountTierId: input.discountTierId } : {}),
    },
  });

  return adminUserDto(result);
}

export async function listAdminParts(query: {
  page?: number;
  pageSize?: number;
  q?: string;
  categoryId?: number;
  isActive?: boolean;
}) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const filter: Record<string, unknown> = {};
  if (query.q) {
    filter.$or = [
      { name: { $regex: query.q, $options: 'i' } },
      { sku: { $regex: query.q, $options: 'i' } },
    ];
  }
  if (query.categoryId != null) filter.category_id = query.categoryId;
  if (query.isActive !== undefined) filter.is_active = query.isActive;

  const total = await db.collection(COLLECTIONS.parts).countDocuments(filter);
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find(filter)
    .sort({ name: 1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const categoryIds = [
    ...new Set(parts.map((p) => p.category_id as number).filter((id) => typeof id === 'number')),
  ];
  const categories =
    categoryIds.length > 0
      ? await db
          .collection(COLLECTIONS.categories)
          .find({ id: { $in: categoryIds } })
          .toArray()
      : [];
  const categoryNameById = new Map(categories.map((c) => [c.id as number, c.name as string]));

  const items = parts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryId: p.category_id,
    categoryName: categoryNameById.get(p.category_id as number) ?? null,
    basePrice: toApiMoney(p.base_price_cents as number),
    minQty: partMinQty(p),
    isActive: p.is_active,
  }));

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

async function resolveUniqueCategorySlug(baseSlug: string, excludeId?: number): Promise<string> {
  const db = getDb();
  let slug = baseSlug;
  let suffix = 0;
  while (true) {
    const filter: Record<string, unknown> = { slug };
    if (excludeId != null) filter.id = { $ne: excludeId };
    const existing = await db.collection(COLLECTIONS.categories).findOne(filter);
    if (!existing) return slug;
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }
}

async function assertCategoryExists(categoryId: number): Promise<void> {
  const db = getDb();
  const category = await db.collection(COLLECTIONS.categories).findOne({ id: categoryId });
  if (!category) {
    throw new AppError(404, 'NOT_FOUND', 'Category not found');
  }
}

export async function listAdminCategories() {
  return listCategories();
}

export async function createCategory(
  input: { name: string; slug?: string; parentId?: number | null },
  actorUserId?: number,
) {
  const db = getDb();
  if (input.parentId != null) {
    await assertCategoryExists(input.parentId);
  }

  const baseSlug = input.slug ?? slugifyName(input.name);
  const slug = await resolveUniqueCategorySlug(baseSlug);
  const id = await nextId('categories');
  const doc = {
    id,
    name: input.name,
    slug,
    parent_id: input.parentId ?? null,
  };

  await db.collection(COLLECTIONS.categories).insertOne(doc);
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'CATEGORY_CREATED',
    entity: 'categories',
    entityId: String(id),
    metadata: { slug },
  });

  return { id: doc.id, name: doc.name, slug: doc.slug, parentId: doc.parent_id };
}

export async function updateCategory(
  categoryId: number,
  input: { name?: string; parentId?: number | null },
  actorUserId?: number,
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.categories).findOne({ id: categoryId });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Category not found');
  }

  if (input.parentId != null) {
    if (input.parentId === categoryId) {
      throw new AppError(400, 'INVALID_PARENT', 'Category cannot be its own parent');
    }
    await assertCategoryExists(input.parentId);
  }

  const update: Record<string, unknown> = {};
  if (input.name !== undefined) update.name = input.name;
  if (input.parentId !== undefined) update.parent_id = input.parentId;

  if (Object.keys(update).length === 0) {
    return {
      id: existing.id,
      name: existing.name,
      slug: existing.slug,
      parentId: existing.parent_id,
    };
  }

  const result = await db.collection(COLLECTIONS.categories).findOneAndUpdate(
    { id: categoryId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Category not found');
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'CATEGORY_UPDATED',
    entity: 'categories',
    entityId: String(categoryId),
  });

  return {
    id: result.id,
    name: result.name,
    slug: result.slug,
    parentId: result.parent_id,
  };
}

export async function deleteCategory(categoryId: number, actorUserId?: number): Promise<void> {
  const db = getDb();
  const category = await db.collection(COLLECTIONS.categories).findOne({ id: categoryId });
  if (!category) {
    throw new AppError(404, 'NOT_FOUND', 'Category not found');
  }

  const childCount = await db
    .collection(COLLECTIONS.categories)
    .countDocuments({ parent_id: categoryId });
  if (childCount > 0) {
    throw new AppError(409, 'CATEGORY_HAS_CHILDREN', 'Cannot delete a category that has subcategories');
  }

  const parts = await db
    .collection(COLLECTIONS.parts)
    .find({ category_id: categoryId })
    .project({ id: 1 })
    .toArray();
  const partIds = parts.map((p) => p.id as number);

  if (partIds.length > 0) {
    await db.collection(COLLECTIONS.parts).updateMany(
      { id: { $in: partIds } },
      { $set: { is_active: false } },
    );
  }

  await db.collection(COLLECTIONS.categories).deleteOne({ id: categoryId });
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'CATEGORY_DELETED',
    entity: 'categories',
    entityId: String(categoryId),
    metadata: { partsDeactivated: partIds.length },
  });
}

export async function createPart(input: {
  sku: string;
  name: string;
  description?: string;
  categoryId: number;
  manufacturer?: string;
  basePrice: number;
  minQty?: number;
  weightKg?: number;
  specs?: Record<string, unknown>;
  isActive?: boolean;
}, actorUserId?: number) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.parts).findOne({ sku: input.sku });
  if (existing) {
    throw new AppError(409, 'SKU_EXISTS', 'SKU already exists');
  }

  await assertCategoryExists(input.categoryId);

  const id = await nextId('parts');
  const minQty = input.minQty ?? DEFAULT_PART_MIN_QTY;
  const doc = {
    id,
    sku: input.sku,
    name: input.name,
    description: input.description ?? null,
    category_id: input.categoryId,
    manufacturer: input.manufacturer ?? null,
    base_price_cents: decimalToCents(input.basePrice),
    min_qty: minQty,
    weight_kg: input.weightKg ?? null,
    specs: input.specs ?? null,
    is_active: input.isActive ?? true,
    created_at: new Date(),
  };

  await db.collection(COLLECTIONS.parts).insertOne(doc);

  const warehouses = await db.collection(COLLECTIONS.warehouses).find().project({ id: 1 }).toArray();
  if (warehouses.length > 0) {
    await db.collection(COLLECTIONS.inventory).insertMany(
      warehouses.map((w) => ({
        warehouse_id: w.id,
        part_id: id,
        quantity: 0,
        min_qty: minQty,
      })),
    );
  }
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'PART_CREATED',
    entity: 'parts',
    entityId: String(id),
    metadata: { sku: input.sku },
  });
  return {
    id: doc.id,
    sku: doc.sku,
    name: doc.name,
    basePrice: toApiMoney(doc.base_price_cents),
    minQty: doc.min_qty,
  };
}

export async function updatePart(
  partId: number,
  input: Partial<{
    sku: string;
    name: string;
    description: string;
    categoryId: number;
    manufacturer: string;
    basePrice: number;
    minQty: number;
    weightKg: number;
    specs: Record<string, unknown>;
    isActive: boolean;
  }>,
  actorUserId?: number,
) {
  const db = getDb();
  if (input.categoryId !== undefined) {
    await assertCategoryExists(input.categoryId);
  }

  const update: Record<string, unknown> = {};
  if (input.sku !== undefined) update.sku = input.sku;
  if (input.name !== undefined) update.name = input.name;
  if (input.description !== undefined) update.description = input.description;
  if (input.categoryId !== undefined) update.category_id = input.categoryId;
  if (input.manufacturer !== undefined) update.manufacturer = input.manufacturer;
  if (input.basePrice !== undefined) update.base_price_cents = decimalToCents(input.basePrice);
  if (input.minQty !== undefined) update.min_qty = input.minQty;
  if (input.weightKg !== undefined) update.weight_kg = input.weightKg;
  if (input.specs !== undefined) update.specs = input.specs;
  if (input.isActive !== undefined) update.is_active = input.isActive;

  const result = await db.collection(COLLECTIONS.parts).findOneAndUpdate(
    { id: partId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Part not found');
  }

  if (input.minQty !== undefined) {
    await db.collection(COLLECTIONS.inventory).updateMany(
      { part_id: partId },
      { $set: { min_qty: input.minQty } },
    );
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'PART_UPDATED',
    entity: 'parts',
    entityId: String(partId),
  });

  return {
    id: result.id,
    sku: result.sku,
    name: result.name,
    basePrice: toApiMoney(result.base_price_cents as number),
    minQty: partMinQty(result),
    isActive: result.is_active,
  };
}

export async function deletePart(partId: number, actorUserId?: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.parts).updateOne(
    { id: partId },
    { $set: { is_active: false } },
  );
  if (result.matchedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Part not found');
  }
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'PART_DEACTIVATED',
    entity: 'parts',
    entityId: String(partId),
  });
}

function serializeWarehouse(w: Record<string, unknown>, operatorCount = 0) {
  return {
    id: w.id,
    code: w.code,
    name: w.name,
    address: (w.address as string | null) ?? null,
    latitude: (w.latitude as number | null) ?? null,
    longitude: (w.longitude as number | null) ?? null,
    operatorCount,
  };
}

export async function listWarehouses() {
  const db = getDb();
  const rows = await db.collection(COLLECTIONS.warehouses).find().sort({ name: 1 }).toArray();
  const counts = await db
    .collection(COLLECTIONS.users)
    .aggregate<{ _id: number; count: number }>([
      { $match: { warehouse_id: { $ne: null } } },
      { $group: { _id: '$warehouse_id', count: { $sum: 1 } } },
    ])
    .toArray();
  const countMap = new Map(counts.map((c) => [c._id, c.count]));
  return rows.map((w) => serializeWarehouse(w, countMap.get(w.id as number) ?? 0));
}

export async function createWarehouse(
  input: { code: string; name: string; address?: string; latitude: number; longitude: number },
  actorUserId?: number,
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.warehouses).findOne({ code: input.code });
  if (existing) {
    throw new AppError(409, 'CODE_EXISTS', 'Warehouse code already exists');
  }

  const id = await nextId('warehouses');
  const doc = {
    id,
    code: input.code,
    name: input.name,
    address: input.address ?? null,
    latitude: input.latitude,
    longitude: input.longitude,
  };
  await db.collection(COLLECTIONS.warehouses).insertOne(doc);

  // Create empty inventory rows for every part so the warehouse can be stocked.
  const parts = await db.collection(COLLECTIONS.parts).find({}).project({ id: 1, min_qty: 1 }).toArray();
  if (parts.length > 0) {
    await db.collection(COLLECTIONS.inventory).insertMany(
      parts.map((p) => ({
        warehouse_id: id,
        part_id: p.id as number,
        quantity: 0,
        min_qty: partMinQty(p),
      })),
    );
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'WAREHOUSE_CREATED',
    entity: 'warehouses',
    entityId: String(id),
    metadata: { code: input.code },
  });
  return serializeWarehouse(doc);
}

export async function updateWarehouse(
  warehouseId: number,
  input: Partial<{ code: string; name: string; address: string; latitude: number; longitude: number }>,
  actorUserId?: number,
) {
  const db = getDb();
  if (input.code !== undefined) {
    const clash = await db
      .collection(COLLECTIONS.warehouses)
      .findOne({ code: input.code, id: { $ne: warehouseId } });
    if (clash) {
      throw new AppError(409, 'CODE_EXISTS', 'Warehouse code already exists');
    }
  }

  const update: Record<string, unknown> = {};
  if (input.code !== undefined) update.code = input.code;
  if (input.name !== undefined) update.name = input.name;
  if (input.address !== undefined) update.address = input.address;
  if (input.latitude !== undefined) update.latitude = input.latitude;
  if (input.longitude !== undefined) update.longitude = input.longitude;

  const result = await db.collection(COLLECTIONS.warehouses).findOneAndUpdate(
    { id: warehouseId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'WAREHOUSE_UPDATED',
    entity: 'warehouses',
    entityId: String(warehouseId),
  });
  return serializeWarehouse(result);
}

export async function deleteWarehouse(warehouseId: number, actorUserId?: number): Promise<void> {
  const db = getDb();
  const warehouse = await db.collection(COLLECTIONS.warehouses).findOne({ id: warehouseId });
  if (!warehouse) {
    throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
  }

  const orderCount = await db
    .collection(COLLECTIONS.orders)
    .countDocuments({ warehouse_id: warehouseId });
  if (orderCount > 0) {
    throw new AppError(409, 'WAREHOUSE_IN_USE', 'Cannot delete a warehouse that has orders');
  }

  await db.collection(COLLECTIONS.inventory).deleteMany({ warehouse_id: warehouseId });
  await db
    .collection(COLLECTIONS.users)
    .updateMany({ warehouse_id: warehouseId }, { $set: { warehouse_id: null } });
  await db.collection(COLLECTIONS.warehouses).deleteOne({ id: warehouseId });

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'WAREHOUSE_DELETED',
    entity: 'warehouses',
    entityId: String(warehouseId),
  });
}

export async function listInventory(query: { warehouseId?: number; page?: number; pageSize?: number }) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const filter: Record<string, unknown> = {};
  if (query.warehouseId) filter.warehouse_id = query.warehouseId;

  const total = await db.collection(COLLECTIONS.inventory).countDocuments(filter);
  const rows = await db
    .collection(COLLECTIONS.inventory)
    .find(filter)
    .skip(skip)
    .limit(limit)
    .toArray();

  const partIds = rows.map((r) => r.part_id as number);
  const parts = await db.collection(COLLECTIONS.parts).find({ id: { $in: partIds } }).toArray();
  const partMap = new Map(parts.map((p) => [p.id as number, p]));

  const items = rows.map((r) => ({
    warehouseId: r.warehouse_id,
    partId: r.part_id,
    sku: partMap.get(r.part_id as number)?.sku,
    name: partMap.get(r.part_id as number)?.name,
    quantity: r.quantity,
    minQty: r.min_qty,
  }));

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

// Per-warehouse stock, each warehouse's items sorted by quantity ascending
// (least stocked first) so low stock surfaces at the top.
export async function listInventoryOverview() {
  const db = getDb();
  const [warehouses, inventory] = await Promise.all([
    db.collection(COLLECTIONS.warehouses).find().sort({ name: 1 }).toArray(),
    db.collection(COLLECTIONS.inventory).find().toArray(),
  ]);

  const partIds = [...new Set(inventory.map((r) => r.part_id as number))];
  const parts =
    partIds.length > 0
      ? await db.collection(COLLECTIONS.parts).find({ id: { $in: partIds } }).toArray()
      : [];
  const partMap = new Map(parts.map((p) => [p.id as number, p]));

  return warehouses.map((w) => {
    const items = inventory
      .filter((r) => r.warehouse_id === w.id)
      .map((r) => {
        const part = partMap.get(r.part_id as number);
        return {
          partId: r.part_id,
          sku: (part?.sku as string | undefined) ?? null,
          name: (part?.name as string | undefined) ?? null,
          quantity: r.quantity as number,
          minQty: r.min_qty as number,
        };
      })
      .sort((a, b) => a.quantity - b.quantity);
    return {
      warehouse: { id: w.id, code: w.code, name: w.name },
      items,
    };
  });
}

export async function updateInventory(
  warehouseId: number,
  partId: number,
  quantity: number,
  actorUserId?: number,
) {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.inventory).findOneAndUpdate(
    { warehouse_id: warehouseId, part_id: partId },
    { $set: { quantity } },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Inventory record not found');
  }
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'INVENTORY_UPDATED',
    entity: 'inventory',
    entityId: `${warehouseId}:${partId}`,
    metadata: { quantity },
  });
  return {
    warehouseId: result.warehouse_id,
    partId: result.part_id,
    quantity: result.quantity,
    minQty: result.min_qty,
  };
}

export async function listShippingZones() {
  const db = getDb();
  const zones = await db.collection(COLLECTIONS.shipping_zones).find().toArray();
  return zones.map((z) => ({
    id: z.id,
    name: z.name,
    baseFee: toApiMoney(z.base_fee_cents as number),
    perKmFee: toApiMoney(z.per_km_fee_cents as number),
    maxKm: z.max_km,
  }));
}

export async function createShippingZone(
  input: {
    name: string;
    baseFee: number;
    perKmFee: number;
    maxKm?: number | null;
  },
  actorUserId?: number,
) {
  const db = getDb();
  const id = await nextId('shipping_zones');
  const doc = {
    id,
    name: input.name,
    base_fee_cents: decimalToCents(input.baseFee),
    per_km_fee_cents: decimalToCents(input.perKmFee),
    max_km: input.maxKm ?? null,
  };
  await db.collection(COLLECTIONS.shipping_zones).insertOne(doc);
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'SHIPPING_ZONE_CREATED',
    entity: 'shipping_zones',
    entityId: String(id),
  });
  return {
    id: doc.id,
    name: doc.name,
    baseFee: toApiMoney(doc.base_fee_cents),
    perKmFee: toApiMoney(doc.per_km_fee_cents),
    maxKm: doc.max_km,
  };
}

export async function updateShippingZone(
  zoneId: number,
  input: Partial<{ name: string; baseFee: number; perKmFee: number; maxKm: number | null }>,
  actorUserId?: number,
) {
  const db = getDb();
  const update: Record<string, unknown> = {};
  if (input.name !== undefined) update.name = input.name;
  if (input.baseFee !== undefined) update.base_fee_cents = decimalToCents(input.baseFee);
  if (input.perKmFee !== undefined) update.per_km_fee_cents = decimalToCents(input.perKmFee);
  if (input.maxKm !== undefined) update.max_km = input.maxKm;

  const result = await db.collection(COLLECTIONS.shipping_zones).findOneAndUpdate(
    { id: zoneId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Shipping zone not found');
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'SHIPPING_ZONE_UPDATED',
    entity: 'shipping_zones',
    entityId: String(zoneId),
  });

  return {
    id: result.id,
    name: result.name,
    baseFee: toApiMoney(result.base_fee_cents as number),
    perKmFee: toApiMoney(result.per_km_fee_cents as number),
    maxKm: result.max_km,
  };
}

export async function deleteShippingZone(zoneId: number, actorUserId?: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.shipping_zones).deleteOne({ id: zoneId });
  if (result.deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Shipping zone not found');
  }
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'SHIPPING_ZONE_DELETED',
    entity: 'shipping_zones',
    entityId: String(zoneId),
  });
}

export async function listDiscountTiers() {
  const db = getDb();
  const tiers = await db.collection(COLLECTIONS.discount_tiers).find().sort({ percent: 1 }).toArray();
  return tiers.map((t) => ({
    id: t.id,
    code: t.code,
    label: t.label,
    percent: t.percent,
    minYearlySpend: toApiMoney(t.min_yearly_spend_cents as number),
  }));
}

export async function createDiscountTier(
  input: { code: string; label: string; percent: number; minYearlySpend: number },
  actorUserId?: number,
) {
  const db = getDb();
  const code = input.code.trim().toUpperCase();

  const existing = await db.collection(COLLECTIONS.discount_tiers).findOne({ code });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'A discount tier with this code already exists');
  }

  const id = await nextId('discount_tiers');
  const doc = {
    id,
    code,
    label: input.label,
    percent: input.percent,
    min_yearly_spend_cents: decimalToCents(input.minYearlySpend),
  };
  await db.collection(COLLECTIONS.discount_tiers).insertOne(doc);
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'DISCOUNT_TIER_CREATED',
    entity: 'discount_tiers',
    entityId: String(id),
  });

  return {
    id: doc.id,
    code: doc.code,
    label: doc.label,
    percent: doc.percent,
    minYearlySpend: toApiMoney(doc.min_yearly_spend_cents),
  };
}

export async function updateDiscountTier(
  tierId: number,
  input: Partial<{ label: string; percent: number; minYearlySpend: number }>,
  actorUserId?: number,
) {
  const db = getDb();
  const update: Record<string, unknown> = {};
  if (input.label !== undefined) update.label = input.label;
  if (input.percent !== undefined) update.percent = input.percent;
  if (input.minYearlySpend !== undefined) {
    update.min_yearly_spend_cents = decimalToCents(input.minYearlySpend);
  }

  const result = await db.collection(COLLECTIONS.discount_tiers).findOneAndUpdate(
    { id: tierId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Discount tier not found');
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'DISCOUNT_TIER_UPDATED',
    entity: 'discount_tiers',
    entityId: String(tierId),
  });

  return {
    id: result.id,
    code: result.code,
    label: result.label,
    percent: result.percent,
    minYearlySpend: toApiMoney(result.min_yearly_spend_cents as number),
  };
}

export async function listApiKeys() {
  const db = getDb();
  const keys = await db.collection(COLLECTIONS.api_keys).find().toArray();
  return keys.map((k) => ({
    id: k.id,
    label: k.label,
    scopes: k.scopes,
    isActive: k.is_active,
    createdAt: (k.created_at as Date).toISOString(),
    lastUsedAt: k.last_used_at ? (k.last_used_at as Date).toISOString() : null,
  }));
}

function generateApiKeyPlaintext(): string {
  return `ak_live_${randomBytes(18).toString('base64url')}`;
}

export async function createApiKey(ownerUserId: number, label: string, scopes: string[]) {
  const db = getDb();
  const plaintext = generateApiKeyPlaintext();
  const keyHash = createHash('sha256').update(plaintext).digest('hex');
  const id = await nextId('api_keys');

  await db.collection(COLLECTIONS.api_keys).insertOne({
    id,
    owner_user_id: ownerUserId,
    label,
    key_hash: keyHash,
    scopes,
    is_active: true,
    created_at: new Date(),
    last_used_at: null,
  });

  return { id, label, scopes, key: plaintext };
}

export async function deleteApiKey(keyId: number, actorUserId?: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.api_keys).deleteOne({ id: keyId });
  if (result.deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'API key not found');
  }
  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'API_KEY_DELETED',
    entity: 'api_keys',
    entityId: String(keyId),
  });
}
