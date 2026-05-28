import { createHash, randomBytes } from 'crypto';
import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { decimalToCents, toApiMoney } from '../../lib/money.js';
import { parsePagination, skipLimit } from '../../lib/pagination.js';
import { AppError } from '../../types/index.js';
import { updateOrderStatus } from '../orders/service.js';
import type { OrderStatus, Role } from '../../types/index.js';

export async function getStatsOverview() {
  const db = getDb();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [ordersToday, revenueAgg, lowStockCount, pendingShipments] = await Promise.all([
    db.collection(COLLECTIONS.orders).countDocuments({ created_at: { $gte: todayStart } }),
    db
      .collection(COLLECTIONS.orders)
      .aggregate([
        { $match: { created_at: { $gte: todayStart }, status: { $ne: 'CANCELLED' } } },
        { $group: { _id: null, total: { $sum: '$total_cents' } } },
      ])
      .toArray(),
    db.collection(COLLECTIONS.inventory).countDocuments({
      $expr: { $lt: ['$quantity', '$min_qty'] },
    }),
    db.collection(COLLECTIONS.shipments).countDocuments({ status: 'PENDING' }),
  ]);

  return {
    ordersToday,
    revenueToday: toApiMoney((revenueAgg[0]?.total as number) ?? 0),
    lowStockCount,
    pendingShipments,
  };
}

export async function listAdminOrders(query: { page?: number; pageSize?: number; status?: string }) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  const total = await db.collection(COLLECTIONS.orders).countDocuments(filter);
  const orders = await db
    .collection(COLLECTIONS.orders)
    .find(filter)
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const items = orders.map((o) => ({
    id: o.id,
    reference: o.reference,
    userId: o.user_id,
    total: toApiMoney(o.total_cents as number),
    status: o.status,
    createdAt: (o.created_at as Date).toISOString(),
  }));

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function patchOrderStatus(orderId: number, status: OrderStatus) {
  return updateOrderStatus(orderId, status);
}

export async function listUsers(query: { page?: number; pageSize?: number }) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const total = await db.collection(COLLECTIONS.users).countDocuments();
  const users = await db
    .collection(COLLECTIONS.users)
    .find()
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const items = users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    firstName: u.first_name,
    lastName: u.last_name,
    phone: u.phone,
    isActive: u.is_active,
    createdAt: (u.created_at as Date).toISOString(),
  }));

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function patchUser(
  userId: number,
  input: Partial<{ role: Role; isActive: boolean; firstName: string; lastName: string; phone: string }>,
) {
  const db = getDb();
  const update: Record<string, unknown> = { updated_at: new Date() };
  if (input.role !== undefined) update.role = input.role;
  if (input.isActive !== undefined) update.is_active = input.isActive;
  if (input.firstName !== undefined) update.first_name = input.firstName;
  if (input.lastName !== undefined) update.last_name = input.lastName;
  if (input.phone !== undefined) update.phone = input.phone;

  const result = await db.collection(COLLECTIONS.users).findOneAndUpdate(
    { id: userId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  return {
    id: result.id,
    email: result.email,
    role: result.role,
    firstName: result.first_name,
    lastName: result.last_name,
    phone: result.phone,
    isActive: result.is_active,
  };
}

export async function listAdminParts(query: { page?: number; pageSize?: number; q?: string }) {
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

  const total = await db.collection(COLLECTIONS.parts).countDocuments(filter);
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find(filter)
    .sort({ name: 1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const items = parts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryId: p.category_id,
    basePrice: toApiMoney(p.base_price_cents as number),
    isActive: p.is_active,
  }));

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function createPart(input: {
  sku: string;
  name: string;
  description?: string;
  categoryId: number;
  manufacturer?: string;
  basePrice: number;
  weightKg?: number;
  specs?: Record<string, unknown>;
  isActive?: boolean;
}) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.parts).findOne({ sku: input.sku });
  if (existing) {
    throw new AppError(409, 'SKU_EXISTS', 'SKU already exists');
  }

  const id = await nextId('parts');
  const doc = {
    id,
    sku: input.sku,
    name: input.name,
    description: input.description ?? null,
    category_id: input.categoryId,
    manufacturer: input.manufacturer ?? null,
    base_price_cents: decimalToCents(input.basePrice),
    weight_kg: input.weightKg ?? null,
    specs: input.specs ?? null,
    is_active: input.isActive ?? true,
    created_at: new Date(),
  };

  await db.collection(COLLECTIONS.parts).insertOne(doc);
  return { id: doc.id, sku: doc.sku, name: doc.name, basePrice: toApiMoney(doc.base_price_cents) };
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
    weightKg: number;
    specs: Record<string, unknown>;
    isActive: boolean;
  }>,
) {
  const db = getDb();
  const update: Record<string, unknown> = {};
  if (input.sku !== undefined) update.sku = input.sku;
  if (input.name !== undefined) update.name = input.name;
  if (input.description !== undefined) update.description = input.description;
  if (input.categoryId !== undefined) update.category_id = input.categoryId;
  if (input.manufacturer !== undefined) update.manufacturer = input.manufacturer;
  if (input.basePrice !== undefined) update.base_price_cents = decimalToCents(input.basePrice);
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

  return {
    id: result.id,
    sku: result.sku,
    name: result.name,
    basePrice: toApiMoney(result.base_price_cents as number),
    isActive: result.is_active,
  };
}

export async function deletePart(partId: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.parts).updateOne(
    { id: partId },
    { $set: { is_active: false } },
  );
  if (result.matchedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Part not found');
  }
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

export async function updateInventory(warehouseId: number, partId: number, quantity: number) {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.inventory).findOneAndUpdate(
    { warehouse_id: warehouseId, part_id: partId },
    { $set: { quantity } },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Inventory record not found');
  }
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

export async function createShippingZone(input: {
  name: string;
  baseFee: number;
  perKmFee: number;
  maxKm?: number | null;
}) {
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

  return {
    id: result.id,
    name: result.name,
    baseFee: toApiMoney(result.base_fee_cents as number),
    perKmFee: toApiMoney(result.per_km_fee_cents as number),
    maxKm: result.max_km,
  };
}

export async function deleteShippingZone(zoneId: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.shipping_zones).deleteOne({ id: zoneId });
  if (result.deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Shipping zone not found');
  }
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

export async function updateDiscountTier(
  tierId: number,
  input: Partial<{ label: string; percent: number; minYearlySpend: number }>,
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

export async function deleteApiKey(keyId: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.api_keys).deleteOne({ id: keyId });
  if (result.deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'API key not found');
  }
}
