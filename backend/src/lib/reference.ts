import { ClientSession } from 'mongodb';
import { COLLECTIONS, getDb } from '../db/client.js';

const COUNTER_MAX_ID_COLLECTION: Record<string, string> = {
  users: COLLECTIONS.users,
  addresses: COLLECTIONS.addresses,
  vehicles: COLLECTIONS.vehicles,
  parts: COLLECTIONS.parts,
  categories: COLLECTIONS.categories,
  shipping_zones: COLLECTIONS.shipping_zones,
  warehouses: COLLECTIONS.warehouses,
  service_centers: COLLECTIONS.service_centers,
  service_types: COLLECTIONS.service_types,
  appointments: COLLECTIONS.appointments,
  orders: COLLECTIONS.orders,
  order_items: COLLECTIONS.order_items,
  shipments: COLLECTIONS.shipments,
  payments: COLLECTIONS.payments,
  invoices: COLLECTIONS.invoices,
  api_keys: COLLECTIONS.api_keys,
  audit_logs: COLLECTIONS.audit_logs,
};

async function ensureCounterAtLeastMaxId(
  name: string,
  session?: ClientSession,
): Promise<void> {
  const collectionName = COUNTER_MAX_ID_COLLECTION[name];
  if (!collectionName) return;

  const db = getDb();
  const maxDoc = await db
    .collection(collectionName)
    .findOne({}, { sort: { id: -1 }, projection: { id: 1 }, session });

  const maxId = typeof maxDoc?.id === 'number' ? maxDoc.id : 0;
  if (maxId === 0) return;

  const counter = await db.collection(COLLECTIONS.counters).findOne(
    { _id: name as unknown as import('mongodb').ObjectId },
    { session },
  );
  const current = typeof counter?.seq === 'number' ? counter.seq : 0;
  if (current >= maxId) return;

  await db.collection(COLLECTIONS.counters).updateOne(
    { _id: name as unknown as import('mongodb').ObjectId },
    { $set: { seq: maxId } },
    { upsert: true, session },
  );
}

export async function nextId(
  name: string,
  session?: ClientSession,
): Promise<number> {
  await ensureCounterAtLeastMaxId(name, session);

  const db = getDb();
  const result = await db.collection(COLLECTIONS.counters).findOneAndUpdate(
    { _id: name as unknown as import('mongodb').ObjectId },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session },
  );
  return result!.seq as number;
}

export async function nextReference(
  kind: string,
  session?: ClientSession,
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const db = getDb();
  const result = await db.collection(COLLECTIONS.reference_counters).findOneAndUpdate(
    { year, kind },
    { $inc: { last_value: 1 } },
    { upsert: true, returnDocument: 'after', session },
  );
  const seq = String(result!.last_value).padStart(6, '0');
  return `${kind}-${year}-${seq}`;
}

export function generateReference(kind: string): Promise<string> {
  return nextReference(kind);
}
