import { COLLECTIONS, getDb } from '../../db/client.js';
import { toApiMoney } from '../../lib/money.js';
import { parsePagination, skipLimit } from '../../lib/pagination.js';
import { AppError } from '../../types/index.js';
import * as catalogService from '../catalog/service.js';
import { findNearestWarehouse, quoteForDestination } from '../shipping/service.js';

export async function listPublicParts(query: {
  categorySlug?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);

  const filter: Record<string, unknown> = { is_active: true };
  if (query.categorySlug) {
    const category = await catalogService.getCategoryBySlug(query.categorySlug);
    if (!category) {
      return { items: [], page: pagination.page, pageSize: pagination.pageSize, total: 0 };
    }
    filter.category_id = category.id;
  }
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
    .sort({ sku: 1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const partIds = parts.map((p) => p.id as number);
  const inventory = partIds.length
    ? await db.collection(COLLECTIONS.inventory).find({ part_id: { $in: partIds } }).toArray()
    : [];
  const stockMap = new Map<number, number>();
  for (const row of inventory) {
    const pid = row.part_id as number;
    stockMap.set(pid, (stockMap.get(pid) ?? 0) + (row.quantity as number));
  }

  const items = parts.map((p) => ({
    sku: p.sku,
    name: p.name,
    basePrice: toApiMoney(p.base_price_cents as number),
    currency: 'EUR',
    inStock: (stockMap.get(p.id as number) ?? 0) > 0,
  }));

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function getPartPrice(sku: string, qty: number) {
  const db = getDb();
  const part = await catalogService.getPartBySku(sku);
  const inventory = await db.collection(COLLECTIONS.inventory).find({ part_id: part.id }).toArray();
  const totalQty = inventory.reduce((sum, r) => sum + (r.quantity as number), 0);
  const unitPrice = toApiMoney(part.base_price_cents as number);

  return {
    sku: part.sku,
    name: part.name,
    currency: 'EUR',
    qty,
    unit_price: unitPrice,
    subtotal: toApiMoney((part.base_price_cents as number) * qty),
    in_stock: totalQty >= qty,
    estimated_dispatch: totalQty >= qty ? '1-2 ditë pune' : '5-7 ditë pune',
  };
}

export async function publicShippingQuote(input: {
  destination: { city: string; postal_code: string; latitude: number; longitude: number };
  items: Array<{ sku: string; qty: number }>;
}) {
  if (input.destination.latitude == null || input.destination.longitude == null) {
    throw new AppError(400, 'ADDRESS_MISSING_COORDS', 'Destination coordinates required');
  }

  const warehouse = await findNearestWarehouse({
    latitude: input.destination.latitude,
    longitude: input.destination.longitude,
  });

  return quoteForDestination(
    warehouse.id as number,
    { latitude: input.destination.latitude, longitude: input.destination.longitude },
    input.items,
  );
}
