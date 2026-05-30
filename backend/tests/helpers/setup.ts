import bcrypt from 'bcrypt';
import { MongoClient } from 'mongodb';
import { connectDb, COLLECTIONS, disconnectDb, getDb } from '../../src/db/client.js';
import { decimalToCents } from '../../src/lib/money.js';
import { disconnectRedis } from '../../src/lib/redis.js';

export async function connectTestDb(): Promise<void> {
  await connectDb();
}

export async function disconnectTestDb(): Promise<void> {
  await disconnectRedis();
  await disconnectDb();
}

export async function clearDatabase(): Promise<void> {
  const db = getDb();
  const collections = Object.values(COLLECTIONS);
  await Promise.all(collections.map((name) => db.collection(name).deleteMany({})));
}

export async function seedMinimalFixtures(): Promise<{
  userId: number;
  addressId: number;
  partId: number;
  warehouseId: number;
}> {
  const db = getDb();
  const now = new Date();
  const passwordHash = await bcrypt.hash('Test12345!', 4);

  await db.collection(COLLECTIONS.counters).insertMany([
    { _id: 'users' as unknown as import('mongodb').ObjectId, seq: 1 },
    { _id: 'orders' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'order_items' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'shipments' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'payments' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'invoices' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'refresh_tokens' as unknown as import('mongodb').ObjectId, seq: 0 },
  ] as import('mongodb').OptionalId<import('mongodb').Document>[]);

  await db.collection(COLLECTIONS.discount_tiers).insertMany([
    { id: 1, code: 'BRONZE', label: 'Bronze', percent: 3, min_yearly_spend_cents: 0 },
    { id: 2, code: 'SILVER', label: 'Silver', percent: 6, min_yearly_spend_cents: decimalToCents(1500) },
    { id: 3, code: 'GOLD', label: 'Gold', percent: 9, min_yearly_spend_cents: decimalToCents(5000) },
    { id: 4, code: 'PLATINUM', label: 'Platinum', percent: 12, min_yearly_spend_cents: decimalToCents(15000) },
  ]);

  await db.collection(COLLECTIONS.shipping_zones).insertMany([
    { id: 1, name: 'Tirana qytet', base_fee_cents: 100, per_km_fee_cents: 10, max_km: 15 },
    { id: 2, name: 'Periferi e qarkut', base_fee_cents: 200, per_km_fee_cents: 15, max_km: 100 },
    { id: 3, name: 'Jashtë qarkut', base_fee_cents: 500, per_km_fee_cents: 20, max_km: null },
  ]);

  await db.collection(COLLECTIONS.warehouses).insertOne({
    id: 1,
    code: 'WH-TIRANE-01',
    name: 'Magazina Tirana',
    address: 'Rruga e Durrësit, Tirana',
    latitude: 41.3275,
    longitude: 19.8187,
  });

  await db.collection(COLLECTIONS.categories).insertOne({
    id: 1,
    name: 'Frena',
    slug: 'frena',
    parent_id: null,
  });

  await db.collection(COLLECTIONS.parts).insertOne({
    id: 1,
    sku: 'BRK-0123',
    name: 'Disqe frenash të përparme — Bosch',
    category_id: 1,
    base_price_cents: 4250,
    is_active: true,
    created_at: now,
  });

  await db.collection(COLLECTIONS.users).insertOne({
    id: 1,
    email: 'test@example.com',
    password_hash: passwordHash,
    role: 'CUSTOMER',
    first_name: 'Test',
    last_name: 'User',
    phone: null,
    is_active: true,
    created_at: now,
    updated_at: now,
  });

  await db.collection(COLLECTIONS.customer_profiles).insertOne({
    user_id: 1,
    tax_id: null,
    discount_tier_id: 2,
    total_spent_cents: decimalToCents(2000),
    notes: null,
  });

  await db.collection(COLLECTIONS.addresses).insertOne({
    id: 1,
    user_id: 1,
    label: 'Home',
    line1: 'Rruga e Durrësit 100',
    city: 'Tirana',
    postal_code: '1001',
    country_code: 'AL',
    latitude: 41.3275,
    longitude: 19.8187,
    is_default: true,
    created_at: now,
  });

  await db.collection(COLLECTIONS.inventory).insertOne({
    warehouse_id: 1,
    part_id: 1,
    quantity: 10,
    min_qty: 5,
  });

  return { userId: 1, addressId: 1, partId: 1, warehouseId: 1 };
}

export async function isMongoAvailable(uri: string): Promise<boolean> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 2000 });
  try {
    await client.connect();
    await client.db().admin().command({ ping: 1 });
    return true;
  } catch {
    return false;
  } finally {
    await client.close();
  }
}
