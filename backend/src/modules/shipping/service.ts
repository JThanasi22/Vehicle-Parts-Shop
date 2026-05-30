import { COLLECTIONS, getDb } from '../../db/client.js';
import { distanceKm } from '../../lib/maps.js';
import { getRedis } from '../../lib/redis.js';
import { centsToDecimal, round2, decimalToCents, toApiMoney } from '../../lib/money.js';
import { AppError } from '../../types/index.js';
import { resolveDiscount } from '../discounts/service.js';

export interface ShippingItem {
  partId: number;
  quantity: number;
}

export interface ShippingQuoteResult {
  distanceKm: number;
  zoneId: number;
  zoneName: string;
  baseFeeCents: number;
  perKmFeeCents: number;
  costCents: number;
  carrier: string;
  etaDays: string;
}

export interface ShippingCoords {
  latitude: number;
  longitude: number;
}

async function getCachedDistance(
  warehouseId: number,
  addressId: number,
  origin: ShippingCoords,
  dest: ShippingCoords,
): Promise<number> {
  const redis = getRedis();
  const cacheKey = `dist:v1:${warehouseId}:${addressId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return parseFloat(cached);
    }
  }

  const dist = await distanceKm(
    { latitude: origin.latitude, longitude: origin.longitude },
    { latitude: dest.latitude, longitude: dest.longitude },
  );

  if (redis) {
    await redis.set(cacheKey, String(dist), 'EX', 86400);
  }
  return dist;
}

async function pickZone(distanceKmVal: number) {
  const db = getDb();
  const zones = await db
    .collection(COLLECTIONS.shipping_zones)
    .find({
      $or: [{ max_km: null }, { max_km: { $gte: distanceKmVal } }],
    })
    .sort({ per_km_fee_cents: 1 })
    .limit(1)
    .toArray();

  if (zones.length === 0) {
    throw new AppError(422, 'NO_SHIPPING_ZONE', 'No shipping zone available for this distance');
  }

  return zones[0]!;
}

function resolveCarrier(distanceKmVal: number): { carrier: string; etaDays: string } {
  if (distanceKmVal <= 100) {
    return { carrier: 'Posta Shqiptare', etaDays: '2-3' };
  }
  return { carrier: 'DHL', etaDays: '1' };
}

export async function computeShippingQuote(
  addressId: number,
  warehouseId: number | undefined,
  items: ShippingItem[],
  userId?: number,
): Promise<ShippingQuoteResult & { subtotalCents: number; warehouseId: number }> {
  void userId;
  const db = getDb();

  const address = await db.collection(COLLECTIONS.addresses).findOne({ id: addressId });
  if (!address) {
    throw new AppError(404, 'NOT_FOUND', 'Address not found');
  }
  if (address.latitude == null || address.longitude == null) {
    throw new AppError(400, 'ADDRESS_MISSING_COORDS', 'Address is missing coordinates');
  }

  const resolvedWarehouseId =
    warehouseId ??
    (await selectWarehouseForItems(
      { latitude: address.latitude as number, longitude: address.longitude as number },
      items,
    ));

  const warehouse = await db
    .collection(COLLECTIONS.warehouses)
    .findOne({ id: resolvedWarehouseId });
  if (!warehouse) {
    throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
  }

  const partIds = items.map((i) => i.partId);
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find({ id: { $in: partIds }, is_active: true })
    .toArray();

  if (parts.length !== partIds.length) {
    throw new AppError(404, 'PART_NOT_FOUND', 'One or more parts not found');
  }

  const partMap = new Map(parts.map((p) => [p.id as number, p]));
  let subtotalCents = 0;
  for (const item of items) {
    const part = partMap.get(item.partId)!;
    subtotalCents += (part.base_price_cents as number) * item.quantity;
  }

  const dist = await getCachedDistance(
    resolvedWarehouseId,
    addressId,
    { latitude: warehouse.latitude as number, longitude: warehouse.longitude as number },
    { latitude: address.latitude as number, longitude: address.longitude as number },
  );

  const zone = await pickZone(dist);
  const baseFeeCents = zone.base_fee_cents as number;
  const perKmFeeCents = zone.per_km_fee_cents as number;
  const costDecimal = round2(
    centsToDecimal(baseFeeCents).add(centsToDecimal(perKmFeeCents).mul(dist)),
  );
  const costCents = decimalToCents(costDecimal);
  const { carrier, etaDays } = resolveCarrier(dist);

  return {
    distanceKm: dist,
    zoneId: zone.id as number,
    zoneName: zone.name as string,
    baseFeeCents,
    perKmFeeCents,
    costCents,
    carrier,
    etaDays,
    subtotalCents,
    warehouseId: resolvedWarehouseId,
  };
}

export async function quoteForUser(
  userId: number,
  addressId: number,
  warehouseId: number | undefined,
  items: ShippingItem[],
) {
  const db = getDb();
  const address = await db.collection(COLLECTIONS.addresses).findOne({
    id: addressId,
    user_id: userId,
  });
  if (!address) {
    throw new AppError(404, 'NOT_FOUND', 'Address not found');
  }

  const quote = await computeShippingQuote(addressId, warehouseId, items, userId);
  const discount = await resolveDiscount(userId, quote.subtotalCents);
  const totalCents = quote.subtotalCents - discount.amountCents + quote.costCents;

  return {
    distanceKm: quote.distanceKm,
    zoneId: quote.zoneId,
    warehouseId: quote.warehouseId,
    cost: toApiMoney(quote.costCents),
    carrier: quote.carrier,
    subtotal: toApiMoney(quote.subtotalCents),
    discount: { percent: discount.totalPercent, amount: toApiMoney(discount.amountCents) },
    total: toApiMoney(totalCents),
  };
}

export async function quoteForDestination(
  warehouseId: number,
  destination: ShippingCoords,
  items: Array<{ sku: string; qty: number }>,
) {
  const db = getDb();
  const warehouse = await db.collection(COLLECTIONS.warehouses).findOne({ id: warehouseId });
  if (!warehouse) {
    throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
  }

  const skus = items.map((i) => i.sku);
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find({ sku: { $in: skus }, is_active: true })
    .toArray();

  if (parts.length !== skus.length) {
    throw new AppError(404, 'PART_NOT_FOUND', 'One or more parts not found');
  }

  const dist = await distanceKm(
    { latitude: warehouse.latitude as number, longitude: warehouse.longitude as number },
    destination,
  );

  const zone = await pickZone(dist);
  const baseFeeCents = zone.base_fee_cents as number;
  const perKmFeeCents = zone.per_km_fee_cents as number;

  const postaCost = round2(
    centsToDecimal(baseFeeCents).add(centsToDecimal(perKmFeeCents).mul(dist)),
  );
  const dhlCost = round2(postaCost.mul(1.85));

  return {
    warehouse: warehouse.code as string,
    distance_km: dist,
    zone: zone.name as string,
    carrier_options: [
      { carrier: 'Posta Shqiptare', cost: toApiMoney(decimalToCents(postaCost)), eta_days: '2-3' },
      { carrier: 'DHL', cost: toApiMoney(decimalToCents(dhlCost)), eta_days: '1' },
    ],
    recommended: {
      carrier: dist <= 100 ? 'Posta Shqiptare' : 'DHL',
      cost: toApiMoney(decimalToCents(dist <= 100 ? postaCost : dhlCost)),
    },
  };
}

/**
 * Picks the warehouse that can fulfil every item in full and is closest to the
 * destination. Throws if no warehouse is configured or none has enough stock.
 */
export async function selectWarehouseForItems(
  destination: ShippingCoords,
  items: ShippingItem[],
): Promise<number> {
  const db = getDb();
  const warehouses = await db.collection(COLLECTIONS.warehouses).find().toArray();
  if (warehouses.length === 0) {
    throw new AppError(422, 'NO_WAREHOUSE', 'No warehouse is configured');
  }

  const partIds = items.map((i) => i.partId);
  const inventory = await db
    .collection(COLLECTIONS.inventory)
    .find({ part_id: { $in: partIds } })
    .toArray();

  const stockByWarehouse = new Map<number, Map<number, number>>();
  for (const row of inventory) {
    const wid = row.warehouse_id as number;
    let stock = stockByWarehouse.get(wid);
    if (!stock) {
      stock = new Map();
      stockByWarehouse.set(wid, stock);
    }
    stock.set(row.part_id as number, row.quantity as number);
  }

  const candidates = warehouses.filter((wh) => {
    if (wh.latitude == null || wh.longitude == null) return false;
    const stock = stockByWarehouse.get(wh.id as number);
    if (!stock) return false;
    return items.every((item) => (stock.get(item.partId) ?? 0) >= item.quantity);
  });

  if (candidates.length === 0) {
    throw new AppError(409, 'INSUFFICIENT_STOCK', 'No warehouse has stock for all items');
  }

  let bestId = candidates[0]!.id as number;
  let bestDist = Infinity;
  for (const wh of candidates) {
    const dist = await distanceKm(
      { latitude: wh.latitude as number, longitude: wh.longitude as number },
      destination,
    );
    if (dist < bestDist) {
      bestDist = dist;
      bestId = wh.id as number;
    }
  }
  return bestId;
}

export async function findNearestWarehouse(destination: ShippingCoords) {
  const db = getDb();
  const warehouses = await db.collection(COLLECTIONS.warehouses).find().toArray();
  let nearest = warehouses[0]!;
  let minDist = Infinity;

  for (const wh of warehouses) {
    const dist = await distanceKm(
      { latitude: wh.latitude as number, longitude: wh.longitude as number },
      destination,
    );
    if (dist < minDist) {
      minDist = dist;
      nearest = wh;
    }
  }

  return nearest;
}
