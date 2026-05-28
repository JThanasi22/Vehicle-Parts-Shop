import { COLLECTIONS, getDb } from '../../db/client.js';
import { toApiMoney } from '../../lib/money.js';
import { parsePagination, skipLimit } from '../../lib/pagination.js';
import { AppError } from '../../types/index.js';

function serializePart(doc: Record<string, unknown>, stock?: { inStock: boolean; totalQty: number }) {
  return {
    id: doc.id,
    sku: doc.sku,
    name: doc.name,
    description: doc.description,
    categoryId: doc.category_id,
    manufacturer: doc.manufacturer,
    basePrice: toApiMoney(doc.base_price_cents as number),
    weightKg: doc.weight_kg,
    specs: doc.specs,
    isActive: doc.is_active,
    createdAt: (doc.created_at as Date).toISOString(),
    ...(stock ?? {}),
  };
}

async function getStockForParts(partIds: number[]) {
  const db = getDb();
  const inventory = await db
    .collection(COLLECTIONS.inventory)
    .find({ part_id: { $in: partIds } })
    .toArray();

  const stockMap = new Map<number, number>();
  for (const row of inventory) {
    const pid = row.part_id as number;
    stockMap.set(pid, (stockMap.get(pid) ?? 0) + (row.quantity as number));
  }

  return partIds.map((id) => {
    const totalQty = stockMap.get(id) ?? 0;
    return { partId: id, inStock: totalQty > 0, totalQty };
  });
}

export async function listParts(query: {
  q?: string;
  categoryId?: number;
  make?: string;
  model?: string;
  year?: number;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  pageSize?: number;
}) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);

  const filter: Record<string, unknown> = { is_active: true };

  if (query.q) {
    filter.$or = [
      { name: { $regex: query.q, $options: 'i' } },
      { sku: { $regex: query.q, $options: 'i' } },
      { description: { $regex: query.q, $options: 'i' } },
    ];
  }
  if (query.categoryId) filter.category_id = query.categoryId;
  const priceFilter: Record<string, number> = {};
  if (query.minPrice != null) priceFilter.$gte = Math.round(query.minPrice * 100);
  if (query.maxPrice != null) priceFilter.$lte = Math.round(query.maxPrice * 100);
  if (Object.keys(priceFilter).length > 0) filter.base_price_cents = priceFilter;

  let partIdsFilter: number[] | null = null;
  if (query.make || query.model || query.year) {
    const compatFilter: Record<string, unknown> = {};
    if (query.make) compatFilter.make = { $regex: query.make, $options: 'i' };
    if (query.model) compatFilter.model = { $regex: query.model, $options: 'i' };
    if (query.year) {
      compatFilter.$and = [
        { $or: [{ year_from: null }, { year_from: { $lte: query.year } }] },
        { $or: [{ year_to: null }, { year_to: { $gte: query.year } }] },
      ];
    }
    const compat = await db.collection(COLLECTIONS.part_compatibility).find(compatFilter).toArray();
    partIdsFilter = [...new Set(compat.map((c) => c.part_id as number))];
    if (partIdsFilter.length === 0) {
      return { items: [], page: pagination.page, pageSize: pagination.pageSize, total: 0 };
    }
    filter.id = { $in: partIdsFilter };
  }

  const total = await db.collection(COLLECTIONS.parts).countDocuments(filter);
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find(filter)
    .sort({ name: 1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const stock = await getStockForParts(parts.map((p) => p.id as number));
  const stockById = new Map(stock.map((s) => [s.partId, s]));

  const items = parts.map((p) =>
    serializePart(p, {
      inStock: stockById.get(p.id as number)?.inStock ?? false,
      totalQty: stockById.get(p.id as number)?.totalQty ?? 0,
    }),
  );

  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function getPartById(id: number) {
  const db = getDb();
  const part = await db.collection(COLLECTIONS.parts).findOne({ id, is_active: true });
  if (!part) {
    throw new AppError(404, 'NOT_FOUND', 'Part not found');
  }

  const compat = await db.collection(COLLECTIONS.part_compatibility).find({ part_id: id }).toArray();
  const stock = await getStockForParts([id]);
  const s = stock[0]!;

  return {
    ...serializePart(part, { inStock: s.inStock, totalQty: s.totalQty }),
    compatibility: compat.map((c) => ({
      make: c.make,
      model: c.model,
      yearFrom: c.year_from,
      yearTo: c.year_to,
    })),
  };
}

export async function getPartBySku(sku: string) {
  const db = getDb();
  const part = await db.collection(COLLECTIONS.parts).findOne({ sku, is_active: true });
  if (!part) {
    throw new AppError(404, 'NOT_FOUND', 'Part not found');
  }
  return part;
}

export async function listCategories() {
  const db = getDb();
  const categories = await db.collection(COLLECTIONS.categories).find().sort({ name: 1 }).toArray();
  return categories.map((c) => ({
    id: c.id,
    parentId: c.parent_id,
    name: c.name,
    slug: c.slug,
  }));
}

export async function getCategoryBySlug(slug: string) {
  const db = getDb();
  return db.collection(COLLECTIONS.categories).findOne({ slug });
}
