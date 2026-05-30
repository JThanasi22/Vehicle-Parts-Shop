import { createHash } from 'crypto';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { getDb, COLLECTIONS } from '../../src/db/client.js';
import {
  clearDatabase,
  connectTestDb,
  disconnectTestDb,
  isMongoAvailable,
  seedMinimalFixtures,
} from '../helpers/setup.js';

const mongoUri = process.env.MONGODB_URI ?? '';
const describeIfMongo = mongoUri ? describe : describe.skip;

const DEMO_KEY = 'ak_test_integration_key_0001';

describeIfMongo('b2b api integration', () => {
  let app: ReturnType<typeof createApp>;
  let mongoReady = false;

  beforeAll(async () => {
    mongoReady = await isMongoAvailable(mongoUri);
    if (!mongoReady) return;
    await connectTestDb();
    app = createApp();
  });

  beforeEach(async () => {
    if (!mongoReady) return;
    await clearDatabase();
    await seedMinimalFixtures();
    const db = getDb();
    await db.collection(COLLECTIONS.api_keys).insertOne({
      id: 1,
      owner_user_id: 1,
      label: 'test',
      key_hash: createHash('sha256').update(DEMO_KEY).digest('hex'),
      scopes: ['parts.read', 'shipping.read'],
      is_active: true,
      created_at: new Date(),
      last_used_at: null,
    });
  });

  afterAll(async () => {
    if (mongoReady) await disconnectTestDb();
  });

  it('returns health without api key', async () => {
    if (!mongoReady) return;
    const res = await request(app).get('/public/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('returns 401 without api key on protected route', async () => {
    if (!mongoReady) return;
    const res = await request(app).get('/public/v1/parts');
    expect(res.status).toBe(401);
  });

  it('returns part price with valid key', async () => {
    if (!mongoReady) return;
    const res = await request(app)
      .get('/public/v1/parts/BRK-0123/price?qty=2')
      .set('X-API-Key', DEMO_KEY);
    expect(res.status).toBe(200);
    expect(res.body.sku).toBe('BRK-0123');
    expect(res.body.subtotal).toBeGreaterThan(0);
  });
});
