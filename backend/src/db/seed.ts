import bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { connectDb, COLLECTIONS, disconnectDb } from './client.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { decimalToCents } from '../lib/money.js';

const CATEGORIES = [
  { id: 1, name: 'Frena', slug: 'frena' },
  { id: 2, name: 'Filtra', slug: 'filtra' },
  { id: 3, name: 'Vajra dhe lëngje', slug: 'vajra-dhe-lengje' },
  { id: 4, name: 'Akumulatorë', slug: 'akumulatore' },
  { id: 5, name: 'Pjesë motorri', slug: 'pjes-motorri' },
  { id: 6, name: 'Elektrike', slug: 'elektrike' },
  { id: 7, name: 'Pjesë trupi', slug: 'pjes-trupi' },
  { id: 8, name: 'Goma', slug: 'goma' },
];

const PART_PREFIXES = ['BRK', 'FLT', 'OIL', 'BAT', 'ENG', 'ELC', 'BDY', 'TYR'];

function generateParts() {
  const parts = [];
  let id = 1;
  for (let catIdx = 0; catIdx < CATEGORIES.length; catIdx++) {
    const cat = CATEGORIES[catIdx]!;
    const prefix = PART_PREFIXES[catIdx]!;
    const count = catIdx === 0 ? 8 : catIdx === CATEGORIES.length - 1 ? 7 : 6;
    for (let i = 1; i <= count; i++) {
      const skuNum = catIdx === 0 ? 120 + i : i;
      const sku = `${prefix}-${String(skuNum).padStart(4, '0')}`;
      const isBrkDemo = sku === 'BRK-0123';
      parts.push({
        id: id++,
        sku,
        name: isBrkDemo
          ? 'Disqe frenash të përparme — Bosch'
          : `${cat.name} — Model ${sku}`,
        description: `Pjesë cilësore për ${cat.name.toLowerCase()}`,
        category_id: cat.id,
        manufacturer: sku.startsWith('BRK') ? 'Bosch' : 'OEM',
        base_price_cents: isBrkDemo ? 4250 : decimalToCents(15 + (id % 20) * 2.5),
        weight_kg: 0.5 + (id % 10) * 0.3,
        specs: { material: 'steel', warranty: '12 months' },
        is_active: true,
        min_qty: 5,
        created_at: new Date(),
      });
    }
  }
  return parts;
}

async function seed(): Promise<void> {
  const db = await connectDb();

  await db.collection(COLLECTIONS.discount_tiers).deleteMany({});
  await db.collection(COLLECTIONS.discount_tiers).insertMany([
    { id: 1, code: 'BRONZE', label: 'Bronze', percent: 3, min_yearly_spend_cents: 0 },
    { id: 2, code: 'SILVER', label: 'Silver', percent: 6, min_yearly_spend_cents: decimalToCents(1500) },
    { id: 3, code: 'GOLD', label: 'Gold', percent: 9, min_yearly_spend_cents: decimalToCents(5000) },
    { id: 4, code: 'PLATINUM', label: 'Platinum', percent: 12, min_yearly_spend_cents: decimalToCents(15000) },
  ]);

  await db.collection(COLLECTIONS.settings).deleteMany({ key: 'discount_config' });
  await db.collection(COLLECTIONS.settings).insertOne({
    key: 'discount_config',
    threshold_cents: decimalToCents(500),
    step_cents: decimalToCents(500),
    max_percent: 5,
    max_total_percent: 20,
  });

  await db.collection(COLLECTIONS.shipping_zones).deleteMany({});
  await db.collection(COLLECTIONS.shipping_zones).insertMany([
    { id: 1, name: 'Tirana qytet', base_fee_cents: 100, per_km_fee_cents: 10, max_km: 15 },
    { id: 2, name: 'Periferi e qarkut', base_fee_cents: 200, per_km_fee_cents: 15, max_km: 100 },
    { id: 3, name: 'Jashtë qarkut', base_fee_cents: 500, per_km_fee_cents: 20, max_km: null },
  ]);

  await db.collection(COLLECTIONS.warehouses).deleteMany({});
  await db.collection(COLLECTIONS.warehouses).insertMany([
    {
      id: 1,
      code: 'WH-TIRANE-01',
      name: 'Magazina Tirana',
      address: 'Rruga e Durrësit, Tirana',
      latitude: 41.3275,
      longitude: 19.8187,
    },
    {
      id: 2,
      code: 'WH-DURRES-01',
      name: 'Magazina Durrës',
      address: 'Porti i Durrësit',
      latitude: 41.3231,
      longitude: 19.4408,
    },
  ]);

  await db.collection(COLLECTIONS.categories).deleteMany({});
  await db.collection(COLLECTIONS.categories).insertMany(
    CATEGORIES.map((c) => ({ ...c, parent_id: null })),
  );

  const parts = generateParts();
  await db.collection(COLLECTIONS.parts).deleteMany({});
  await db.collection(COLLECTIONS.parts).insertMany(parts);

  await db.collection(COLLECTIONS.inventory).deleteMany({});
  const inventory = [];
  for (const part of parts) {
    for (const warehouseId of [1, 2]) {
      inventory.push({
        warehouse_id: warehouseId,
        part_id: part.id,
        quantity: 5 + (part.id * warehouseId) % 46,
        min_qty: part.min_qty ?? 5,
      });
    }
  }
  await db.collection(COLLECTIONS.inventory).insertMany(inventory);

  await db.collection(COLLECTIONS.part_compatibility).deleteMany({});
  const compatibility = parts
    .filter((p) => p.sku.startsWith('BRK') || p.sku.startsWith('FLT') || p.id <= 15)
    .map((p) => ({
      part_id: p.id,
      make: 'Volkswagen',
      model: 'Golf',
      year_from: 2015,
      year_to: 2022,
    }));
  compatibility.push({
    part_id: parts.find((p) => p.sku === 'BRK-0123')!.id,
    make: 'Audi',
    model: 'A4',
    year_from: 2016,
    year_to: 2020,
  });
  await db.collection(COLLECTIONS.part_compatibility).insertMany(compatibility);

  await db.collection(COLLECTIONS.service_centers).deleteMany({});
  await db.collection(COLLECTIONS.service_centers).insertMany([
    { id: 1, name: 'AutoService Tirana 1', address: 'Blloku', city: 'Tirana', latitude: 41.3275, longitude: 19.8187, phone: '+35542123456' },
    { id: 2, name: 'AutoService Tirana 2', address: 'Kombinati', city: 'Tirana', latitude: 41.34, longitude: 19.82, phone: '+35542123457' },
    { id: 3, name: 'AutoService Tirana 3', address: 'Lapraka', city: 'Tirana', latitude: 41.31, longitude: 19.81, phone: '+35542123458' },
    { id: 4, name: 'AutoService Durrës', address: 'Centrum', city: 'Durrës', latitude: 41.3231, longitude: 19.4408, phone: '+35552234567' },
    { id: 5, name: 'AutoService Shkodër', address: 'Qendra', city: 'Shkodër', latitude: 42.0693, longitude: 19.5126, phone: '+35522445678' },
  ]);

  await db.collection(COLLECTIONS.service_types).deleteMany({});
  await db.collection(COLLECTIONS.service_types).insertMany([
    { id: 1, code: 'LARJE', name: 'Larje', default_duration_min: 30 },
    { id: 2, code: 'SERVIS_PLOT', name: 'Servis i plotë', default_duration_min: 180 },
    { id: 3, code: 'VAJRA', name: 'Ndërrim vajrash', default_duration_min: 45 },
    { id: 4, code: 'FRENA', name: 'Kontroll frenash', default_duration_min: 60 },
    { id: 5, code: 'DIAG', name: 'Diagnostikim', default_duration_min: 90 },
  ]);

  await db.collection(COLLECTIONS.users).deleteMany({});
  await db.collection(COLLECTIONS.customer_profiles).deleteMany({});

  const adminHash = await bcrypt.hash('Admin12345!', env.BCRYPT_COST);
  const operatorHash = await bcrypt.hash('Op12345!', env.BCRYPT_COST);
  const clientHash = await bcrypt.hash('Klient12345!', env.BCRYPT_COST);
  const now = new Date();

  await db.collection(COLLECTIONS.users).insertMany([
    { id: 1, email: 'admin@autoservice.al', password_hash: adminHash, role: 'ADMIN', first_name: 'Admin', last_name: 'User', phone: null, is_active: true, warehouse_id: null, created_at: now, updated_at: now },
    { id: 2, email: 'operator@autoservice.al', password_hash: operatorHash, role: 'OPERATOR', first_name: 'Operator', last_name: 'User', phone: null, is_active: true, warehouse_id: 1, created_at: now, updated_at: now },
    { id: 3, email: 'klient@example.com', password_hash: clientHash, role: 'CUSTOMER', first_name: 'Klient', last_name: 'Demo', phone: '+355691234567', is_active: true, warehouse_id: null, created_at: now, updated_at: now },
  ]);

  await db.collection(COLLECTIONS.customer_profiles).insertMany([
    { user_id: 1, tax_id: null, discount_tier_id: null, total_spent_cents: 0, notes: null },
    { user_id: 2, tax_id: null, discount_tier_id: null, total_spent_cents: 0, notes: null },
    { user_id: 3, tax_id: null, discount_tier_id: 2, total_spent_cents: decimalToCents(2000), notes: null },
  ]);

  await db.collection(COLLECTIONS.addresses).deleteMany({});
  await db.collection(COLLECTIONS.addresses).insertOne({
    id: 1,
    user_id: 3,
    label: 'Shtëpi',
    line1: 'Rruga e Durrësit 100',
    city: 'Tirana',
    postal_code: '1001',
    country_code: 'AL',
    latitude: 41.3275,
    longitude: 19.8187,
    is_default: true,
    created_at: now,
  });

  await db.collection(COLLECTIONS.vehicles).deleteMany({});
  await db.collection(COLLECTIONS.vehicles).insertOne({
    id: 1,
    user_id: 3,
    make: 'Volkswagen',
    model: 'Golf',
    year: 2018,
    vin: 'WVWZZZ1KZAW123456',
    plate: 'TR 123 AB',
  });

  const demoKey = 'ak_test_seed_demo_key_0001';
  await db.collection(COLLECTIONS.api_keys).deleteMany({});
  await db.collection(COLLECTIONS.api_keys).insertOne({
    id: 1,
    owner_user_id: 1,
    label: 'seed-demo',
    key_hash: createHash('sha256').update(demoKey).digest('hex'),
    scopes: ['parts.read', 'shipping.read'],
    is_active: true,
    created_at: now,
    last_used_at: null,
  });

  await db.collection(COLLECTIONS.counters).deleteMany({});
  await db.collection(COLLECTIONS.counters).insertMany([
    { _id: 'users' as unknown as import('mongodb').ObjectId, seq: 3 },
    { _id: 'parts' as unknown as import('mongodb').ObjectId, seq: parts.length },
    { _id: 'addresses' as unknown as import('mongodb').ObjectId, seq: 1 },
    { _id: 'vehicles' as unknown as import('mongodb').ObjectId, seq: 1 },
    { _id: 'shipping_zones' as unknown as import('mongodb').ObjectId, seq: 3 },
    { _id: 'warehouses' as unknown as import('mongodb').ObjectId, seq: 2 },
    { _id: 'service_centers' as unknown as import('mongodb').ObjectId, seq: 5 },
    { _id: 'service_types' as unknown as import('mongodb').ObjectId, seq: 5 },
    { _id: 'api_keys' as unknown as import('mongodb').ObjectId, seq: 1 },
    { _id: 'orders' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'order_items' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'shipments' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'payments' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'invoices' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'appointments' as unknown as import('mongodb').ObjectId, seq: 0 },
    { _id: 'audit_logs' as unknown as import('mongodb').ObjectId, seq: 0 },
  ] as import('mongodb').OptionalId<import('mongodb').Document>[]);

  logger.info('Seed completed');
  process.stdout.write(`API Key (save now): ${demoKey}\n`);
}

seed()
  .then(() => disconnectDb())
  .catch((err) => {
    logger.error({ err }, 'Seed failed');
    process.exit(1);
  });
