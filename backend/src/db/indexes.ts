import { connectDb, COLLECTIONS, disconnectDb } from './client.js';
import { logger } from '../config/logger.js';

async function createIndexes(): Promise<void> {
  const db = await connectDb();

  await db.collection(COLLECTIONS.users).createIndex({ email: 1 }, { unique: true });
  await db.collection(COLLECTIONS.users).createIndex({ role: 1 });

  await db.collection(COLLECTIONS.addresses).createIndex({ user_id: 1 });
  await db.collection(COLLECTIONS.vehicles).createIndex({ user_id: 1 });
  await db.collection(COLLECTIONS.vehicles).createIndex({ vin: 1 }, { unique: true, sparse: true });

  await db.collection(COLLECTIONS.categories).createIndex({ slug: 1 }, { unique: true });
  await db.collection(COLLECTIONS.parts).createIndex({ sku: 1 }, { unique: true });
  await db.collection(COLLECTIONS.parts).createIndex({ category_id: 1 });
  await db.collection(COLLECTIONS.parts).createIndex({ is_active: 1, name: 1 });
  await db.collection(COLLECTIONS.part_compatibility).createIndex({ part_id: 1 });

  await db.collection(COLLECTIONS.inventory).createIndex(
    { warehouse_id: 1, part_id: 1 },
    { unique: true },
  );

  await db.collection(COLLECTIONS.orders).createIndex({ reference: 1 }, { unique: true });
  await db.collection(COLLECTIONS.orders).createIndex({ user_id: 1, created_at: -1 });
  await db.collection(COLLECTIONS.orders).createIndex({ status: 1 });

  await db.collection(COLLECTIONS.order_items).createIndex({ order_id: 1 });
  await db.collection(COLLECTIONS.shipments).createIndex({ order_id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.payments).createIndex({ order_id: 1 });
  await db.collection(COLLECTIONS.payments).createIndex({ provider_ref: 1 }, { sparse: true });

  await db.collection(COLLECTIONS.invoices).createIndex({ order_id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.invoices).createIndex({ number: 1 }, { unique: true });

  await db.collection(COLLECTIONS.appointments).createIndex({ service_center_id: 1, scheduled_at: 1 });
  await db.collection(COLLECTIONS.appointments).createIndex({ user_id: 1 });

  await db.collection(COLLECTIONS.api_keys).createIndex({ key_hash: 1 }, { unique: true });
  await db.collection(COLLECTIONS.refresh_tokens).createIndex({ user_id: 1, token_hash: 1 });
  await db.collection(COLLECTIONS.refresh_tokens).createIndex(
    { expires_at: 1 },
    { expireAfterSeconds: 0 },
  );

  await db.collection(COLLECTIONS.discount_tiers).createIndex({ code: 1 }, { unique: true });
  await db.collection(COLLECTIONS.audit_logs).createIndex({ entity: 1, entity_id: 1 });
  await db.collection(COLLECTIONS.password_reset_tokens).createIndex({ token_hash: 1 }, { unique: true });
  await db.collection(COLLECTIONS.password_reset_tokens).createIndex(
    { expires_at: 1 },
    { expireAfterSeconds: 0 },
  );

  logger.info('MongoDB indexes created');
}

createIndexes()
  .then(() => disconnectDb())
  .catch((err) => {
    logger.error({ err }, 'Failed to create indexes');
    process.exit(1);
  });
