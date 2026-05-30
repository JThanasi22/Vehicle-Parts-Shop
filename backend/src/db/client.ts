import { MongoClient, Db, ClientSession } from 'mongodb';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connectDb(): Promise<Db> {
  if (db) return db;
  client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  db = client.db('autoservice');
  logger.info('MongoDB connected');
  return db;
}

export function getDb(): Db {
  if (!db) throw new Error('Database not connected');
  return db;
}

export async function withTransaction<T>(
  fn: (session: ClientSession) => Promise<T>,
): Promise<T> {
  if (!client) throw new Error('Database not connected');
  const session = client.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function disconnectDb(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

export const COLLECTIONS = {
  counters: 'counters',
  users: 'users',
  settings: 'settings',
  discount_tiers: 'discount_tiers',
  customer_profiles: 'customer_profiles',
  addresses: 'addresses',
  vehicles: 'vehicles',
  categories: 'categories',
  parts: 'parts',
  part_compatibility: 'part_compatibility',
  warehouses: 'warehouses',
  inventory: 'inventory',
  service_centers: 'service_centers',
  service_types: 'service_types',
  appointments: 'appointments',
  shipping_zones: 'shipping_zones',
  orders: 'orders',
  order_items: 'order_items',
  shipments: 'shipments',
  payments: 'payments',
  invoices: 'invoices',
  api_keys: 'api_keys',
  reference_counters: 'reference_counters',
  audit_logs: 'audit_logs',
  refresh_tokens: 'refresh_tokens',
  password_reset_tokens: 'password_reset_tokens',
} as const;
