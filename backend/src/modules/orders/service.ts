import { ClientSession } from 'mongodb';
import { COLLECTIONS, getDb, withTransaction } from '../../db/client.js';
import { nextId, nextReference } from '../../lib/reference.js';
import { toApiMoney } from '../../lib/money.js';
import { parsePagination, skipLimit } from '../../lib/pagination.js';
import { AppError } from '../../types/index.js';
import { resolveDiscount } from '../discounts/service.js';
import { computeShippingQuote, selectWarehouseForItems } from '../shipping/service.js';
import { getStripe } from '../../lib/stripe.js';
import { writeAuditLog } from '../../lib/audit.js';
import { presignedInvoiceDownloadUrl } from '../../lib/objectStorage.js';
import type { OrderStatus } from '../../types/index.js';

function serializeOrderItem(doc: Record<string, unknown>, part?: Record<string, unknown>) {
  return {
    id: doc.id,
    orderId: doc.order_id,
    partId: doc.part_id,
    quantity: doc.quantity,
    unitPrice: toApiMoney(doc.unit_price_cents as number),
    lineTotal: toApiMoney(doc.line_total_cents as number),
    part: part
      ? { id: part.id, sku: part.sku, name: part.name }
      : undefined,
  };
}

function serializeShipment(doc: Record<string, unknown>) {
  return {
    id: doc.id,
    orderId: doc.order_id,
    carrier: doc.carrier,
    trackingNo: doc.tracking_no,
    zoneId: doc.zone_id,
    cost: toApiMoney(doc.cost_cents as number),
    distanceKm: doc.distance_km,
    status: doc.status,
    shippedAt: doc.shipped_at ? (doc.shipped_at as Date).toISOString() : null,
    deliveredAt: doc.delivered_at ? (doc.delivered_at as Date).toISOString() : null,
  };
}

function serializePayment(doc: Record<string, unknown>) {
  return {
    id: doc.id,
    orderId: doc.order_id,
    provider: doc.provider,
    providerRef: doc.provider_ref,
    amount: toApiMoney(doc.amount_cents as number),
    currency: doc.currency,
    status: doc.status,
    createdAt: (doc.created_at as Date).toISOString(),
  };
}

async function serializeInvoice(doc: Record<string, unknown>) {
  return {
    id: doc.id,
    orderId: doc.order_id,
    number: doc.number,
    issuedAt: (doc.issued_at as Date).toISOString().slice(0, 10),
    pdfUrl: await presignedInvoiceDownloadUrl(doc, 'api'),
    total: toApiMoney(doc.total_cents as number),
  };
}

export async function serializeOrder(
  order: Record<string, unknown>,
  extras?: {
    items?: Record<string, unknown>[];
    shipment?: Record<string, unknown> | null;
    payments?: Record<string, unknown>[];
    invoice?: Record<string, unknown> | null;
    parts?: Map<number, Record<string, unknown>>;
  },
) {
  const parts = extras?.parts;
  return {
    id: order.id,
    reference: order.reference,
    userId: order.user_id,
    shippingAddressId: order.shipping_address_id,
    warehouseId: order.warehouse_id,
    subtotal: toApiMoney(order.subtotal_cents as number),
    discountPct: order.discount_pct,
    discountAmount: toApiMoney(order.discount_amount_cents as number),
    shippingDistanceKm: order.shipping_distance_km,
    shippingCost: toApiMoney(order.shipping_cost_cents as number),
    total: toApiMoney(order.total_cents as number),
    status: order.status,
    createdAt: (order.created_at as Date).toISOString(),
    updatedAt: (order.updated_at as Date).toISOString(),
    items: extras?.items?.map((i) =>
      serializeOrderItem(i, parts?.get(i.part_id as number)),
    ),
    shipment: extras?.shipment ? serializeShipment(extras.shipment) : extras?.shipment,
    payments: extras?.payments?.map(serializePayment),
    invoice: extras?.invoice ? await serializeInvoice(extras.invoice) : extras?.invoice,
  };
}

async function loadOrderExtras(orderId: number) {
  const db = getDb();
  const [items, shipment, payments, invoice] = await Promise.all([
    db.collection(COLLECTIONS.order_items).find({ order_id: orderId }).toArray(),
    db.collection(COLLECTIONS.shipments).findOne({ order_id: orderId }),
    db.collection(COLLECTIONS.payments).find({ order_id: orderId }).toArray(),
    db.collection(COLLECTIONS.invoices).findOne({ order_id: orderId }),
  ]);

  const partIds = items.map((i) => i.part_id as number);
  const parts = await db.collection(COLLECTIONS.parts).find({ id: { $in: partIds } }).toArray();
  const partMap = new Map(parts.map((p) => [p.id as number, p]));

  return { items, shipment, payments, invoice, parts: partMap };
}

export async function listOrders(
  userId: number,
  query: { page?: number; pageSize?: number; status?: string; q?: string },
) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);

  const filter: Record<string, unknown> = { user_id: userId };
  if (query.status) filter.status = query.status;
  if (query.q) {
    filter.reference = { $regex: query.q, $options: 'i' };
  }

  const total = await db.collection(COLLECTIONS.orders).countDocuments(filter);
  const orders = await db
    .collection(COLLECTIONS.orders)
    .find(filter)
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const items = await Promise.all(orders.map((o) => serializeOrder(o)));
  return { items, page: pagination.page, pageSize: pagination.pageSize, total };
}

export async function getOrder(userId: number, orderId: number, isAdmin = false) {
  const db = getDb();
  const filter: Record<string, unknown> = { id: orderId };
  if (!isAdmin) filter.user_id = userId;

  const order = await db.collection(COLLECTIONS.orders).findOne(filter);
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  const extras = await loadOrderExtras(orderId);
  return await serializeOrder(order, extras);
}

export async function createOrder(
  userId: number,
  input: {
    shippingAddressId: number;
    warehouseId?: number;
    items: Array<{ partId: number; quantity: number }>;
  },
) {
  const order = await withTransaction(async (session) => {
    const db = getDb();
    const partIds = input.items.map((i) => i.partId);

    const address = await db.collection(COLLECTIONS.addresses).findOne(
      { id: input.shippingAddressId, user_id: userId },
      { session },
    );
    if (!address) {
      throw new AppError(404, 'NOT_FOUND', 'Shipping address not found');
    }
    if (address.latitude == null || address.longitude == null) {
      throw new AppError(400, 'ADDRESS_MISSING_COORDS', 'Shipping address is missing coordinates');
    }

    const parts = await db
      .collection(COLLECTIONS.parts)
      .find({ id: { $in: partIds }, is_active: true }, { session })
      .toArray();

    if (parts.length !== partIds.length) {
      throw new AppError(404, 'PART_NOT_FOUND', 'One or more parts not found');
    }

    const partMap = new Map(parts.map((p) => [p.id as number, p]));

    // Pick the nearest warehouse that can fulfil every item. The atomic
    // decrement below still enforces stock if it changed since selection.
    const warehouseId = await selectWarehouseForItems(
      { latitude: address.latitude as number, longitude: address.longitude as number },
      input.items,
    );

    const insufficient: string[] = [];

    for (const item of input.items) {
      const result = await db.collection(COLLECTIONS.inventory).findOneAndUpdate(
        {
          warehouse_id: warehouseId,
          part_id: item.partId,
          quantity: { $gte: item.quantity },
        },
        { $inc: { quantity: -item.quantity } },
        { session, returnDocument: 'after' },
      );

      if (!result) {
        const part = partMap.get(item.partId)!;
        insufficient.push(part.sku as string);
      }
    }

    if (insufficient.length > 0) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', 'Insufficient stock', insufficient);
    }

    let subtotalCents = 0;
    for (const item of input.items) {
      const part = partMap.get(item.partId)!;
      subtotalCents += (part.base_price_cents as number) * item.quantity;
    }

    const discount = await resolveDiscount(userId, subtotalCents);
    const shipping = await computeShippingQuote(
      input.shippingAddressId,
      warehouseId,
      input.items,
      userId,
    );

    const totalCents = subtotalCents - discount.amountCents + shipping.costCents;
    const now = new Date();
    const orderId = await nextId('orders', session);
    const reference = await nextReference('ORD', session);

    const orderDoc = {
      id: orderId,
      reference,
      user_id: userId,
      shipping_address_id: input.shippingAddressId,
      warehouse_id: warehouseId,
      subtotal_cents: subtotalCents,
      discount_pct: discount.totalPercent,
      discount_amount_cents: discount.amountCents,
      shipping_distance_km: shipping.distanceKm,
      shipping_cost_cents: shipping.costCents,
      total_cents: totalCents,
      status: 'CREATED' as OrderStatus,
      created_at: now,
      updated_at: now,
    };

    await db.collection(COLLECTIONS.orders).insertOne(orderDoc, { session });

    const orderItems = [];
    for (const item of input.items) {
      const part = partMap.get(item.partId)!;
      const unitPriceCents = part.base_price_cents as number;
      const lineTotalCents = unitPriceCents * item.quantity;
      const itemId = await nextId('order_items', session);
      const itemDoc = {
        id: itemId,
        order_id: orderId,
        part_id: item.partId,
        quantity: item.quantity,
        unit_price_cents: unitPriceCents,
        line_total_cents: lineTotalCents,
      };
      orderItems.push(itemDoc);
    }
    await db.collection(COLLECTIONS.order_items).insertMany(orderItems, { session });

    const shipmentId = await nextId('shipments', session);
    await db.collection(COLLECTIONS.shipments).insertOne(
      {
        id: shipmentId,
        order_id: orderId,
        carrier: shipping.carrier,
        tracking_no: null,
        zone_id: shipping.zoneId,
        cost_cents: shipping.costCents,
        distance_km: shipping.distanceKm,
        status: 'PENDING',
        shipped_at: null,
        delivered_at: null,
      },
      { session },
    );

    const partMapForSerialize = partMap;
    return await serializeOrder(orderDoc, {
      items: orderItems,
      shipment: {
        id: shipmentId,
        order_id: orderId,
        carrier: shipping.carrier,
        tracking_no: null,
        zone_id: shipping.zoneId,
        cost_cents: shipping.costCents,
        distance_km: shipping.distanceKm,
        status: 'PENDING',
        shipped_at: null,
        delivered_at: null,
      },
      payments: [],
      invoice: null,
      parts: partMapForSerialize,
    });
  });
  await writeAuditLog({
    userId,
    action: 'ORDER_CREATED',
    entity: 'orders',
    entityId: String(order.id),
    metadata: { reference: order.reference },
  });
  return order;
}

export async function cancelOrder(userId: number, orderId: number, isAdmin = false) {
  const order = await withTransaction(async (session) => {
    const db = getDb();
    const filter: Record<string, unknown> = { id: orderId };
    if (!isAdmin) filter.user_id = userId;

    const order = await db.collection(COLLECTIONS.orders).findOne(filter, { session });
    if (!order) {
      throw new AppError(404, 'NOT_FOUND', 'Order not found');
    }

    const status = order.status as OrderStatus;
    if (status !== 'CREATED' && status !== 'PAID') {
      throw new AppError(400, 'INVALID_STATUS', 'Order cannot be cancelled in current status');
    }

    const items = await db
      .collection(COLLECTIONS.order_items)
      .find({ order_id: orderId }, { session })
      .toArray();

    for (const item of items) {
      await db.collection(COLLECTIONS.inventory).updateOne(
        {
          warehouse_id: order.warehouse_id,
          part_id: item.part_id,
        },
        { $inc: { quantity: item.quantity as number } },
        { session },
      );
    }

    if (status === 'PAID') {
      const payment = await db.collection(COLLECTIONS.payments).findOne(
        { order_id: orderId, status: 'SUCCEEDED' },
        { session },
      );
      if (payment?.provider_ref) {
        const stripe = getStripe();
        await stripe.refunds.create({
          payment_intent: payment.provider_ref as string,
        });
        await db.collection(COLLECTIONS.payments).updateOne(
          { id: payment.id },
          { $set: { status: 'REFUNDED' } },
          { session },
        );
      }
    }

    await db.collection(COLLECTIONS.orders).updateOne(
      { id: orderId },
      { $set: { status: 'CANCELLED', updated_at: new Date() } },
      { session },
    );

    await db.collection(COLLECTIONS.shipments).updateOne(
      { order_id: orderId },
      { $set: { status: 'CANCELLED' } },
      { session },
    );

    const updated = await db.collection(COLLECTIONS.orders).findOne({ id: orderId }, { session });
    const extras = await loadOrderExtras(orderId);
    return await serializeOrder(updated!, extras);
  });
  await writeAuditLog({
    userId,
    action: 'ORDER_CANCELLED',
    entity: 'orders',
    entityId: String(orderId),
  });
  return order;
}

async function syncShipmentForOrderStatus(
  orderId: number,
  status: OrderStatus,
  now: Date,
): Promise<void> {
  const db = getDb();
  const shipmentUpdate: Record<string, unknown> = {};

  if (status === 'SHIPPED') {
    shipmentUpdate.status = 'SHIPPED';
    shipmentUpdate.shipped_at = now;
  } else if (status === 'DELIVERED') {
    shipmentUpdate.status = 'DELIVERED';
    shipmentUpdate.delivered_at = now;
    const shipment = await db.collection(COLLECTIONS.shipments).findOne({ order_id: orderId });
    if (shipment && !shipment.shipped_at) {
      shipmentUpdate.shipped_at = now;
    }
  } else if (status === 'CANCELLED' || status === 'REFUNDED') {
    shipmentUpdate.status = 'CANCELLED';
  }

  if (Object.keys(shipmentUpdate).length === 0) return;

  await db.collection(COLLECTIONS.shipments).updateOne({ order_id: orderId }, { $set: shipmentUpdate });
}

export async function updateOrderStatus(orderId: number, status: OrderStatus) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  const now = new Date();
  const update: Record<string, unknown> = { status, updated_at: now };

  const wasPaid = PAID_STATUSES.includes(existing.status as OrderStatus);
  const becomesPaid = status === 'PAID' && !wasPaid;
  if (becomesPaid || (status === 'PAID' && !existing.paid_at)) {
    update.paid_at = existing.paid_at ?? now;
  }

  const result = await db.collection(COLLECTIONS.orders).findOneAndUpdate(
    { id: orderId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  if (becomesPaid) {
    await db.collection(COLLECTIONS.payments).updateMany(
      { order_id: orderId, status: 'PENDING' },
      { $set: { status: 'SUCCEEDED' } },
    );
  }

  await syncShipmentForOrderStatus(orderId, status, now);

  const extras = await loadOrderExtras(orderId);
  return await serializeOrder(result, extras);
}

export async function getOrderForPayment(userId: number, orderId: number) {
  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({
    id: orderId,
    user_id: userId,
  });
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  if (order.status !== 'CREATED') {
    throw new AppError(400, 'INVALID_STATUS', 'Order is not payable');
  }
  return order;
}

export async function markOrderPaid(orderId: number, session?: ClientSession) {
  const db = getDb();
  const now = new Date();
  await db.collection(COLLECTIONS.orders).updateOne(
    { id: orderId },
    { $set: { status: 'PAID', updated_at: now, paid_at: now } },
    { session },
  );
}

const PAID_STATUSES: OrderStatus[] = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];

export async function recordOrderPaid(orderId: number): Promise<void> {
  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order) return;

  const now = new Date();
  await db.collection(COLLECTIONS.orders).updateOne(
    { id: orderId },
    {
      $set: {
        status: 'PAID',
        updated_at: now,
        paid_at: order.paid_at ?? now,
      },
    },
  );

  await db.collection(COLLECTIONS.payments).updateMany(
    { order_id: orderId, status: 'PENDING' },
    { $set: { status: 'SUCCEEDED' } },
  );
}
