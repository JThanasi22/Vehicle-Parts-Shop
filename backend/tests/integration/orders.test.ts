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

describeIfMongo('orders integration', () => {
  let app: ReturnType<typeof createApp>;
  let mongoReady = false;
  let accessToken = '';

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

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'test@example.com',
      password: 'Test12345!',
    });
    accessToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    if (mongoReady) {
      await disconnectTestDb();
    }
  });

  it('creates an order on the happy path', async () => {
    if (!mongoReady) return;

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shippingAddressId: 1,
        warehouseId: 1,
        items: [{ partId: 1, quantity: 1 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.reference).toMatch(/^ORD-/);
    expect(res.body.status).toBe('CREATED');
    expect(res.body.items).toHaveLength(1);
  });

  it('returns 409 when stock is insufficient and leaves inventory unchanged', async () => {
    if (!mongoReady) return;

    const db = getDb();
    await db.collection(COLLECTIONS.inventory).updateOne(
      { warehouse_id: 1, part_id: 1 },
      { $set: { quantity: 0 } },
    );

    const before = await db.collection(COLLECTIONS.inventory).findOne({
      warehouse_id: 1,
      part_id: 1,
    });

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shippingAddressId: 1,
        warehouseId: 1,
        items: [{ partId: 1, quantity: 1 }],
      });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('INSUFFICIENT_STOCK');

    const after = await db.collection(COLLECTIONS.inventory).findOne({
      warehouse_id: 1,
      part_id: 1,
    });
    expect(after?.quantity).toBe(before?.quantity);
  });

  it('allows only one concurrent order when a single unit remains', async () => {
    if (!mongoReady) return;

    const db = getDb();
    await db.collection(COLLECTIONS.inventory).updateOne(
      { warehouse_id: 1, part_id: 1 },
      { $set: { quantity: 1 } },
    );

    const payload = {
      shippingAddressId: 1,
      warehouseId: 1,
      items: [{ partId: 1, quantity: 1 }],
    };

    const [first, second] = await Promise.all([
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload),
      request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const orderCount = await db.collection(COLLECTIONS.orders).countDocuments({});
    expect(orderCount).toBe(1);

    const inventory = await db.collection(COLLECTIONS.inventory).findOne({
      warehouse_id: 1,
      part_id: 1,
    });
    expect(inventory?.quantity).toBe(0);
  });
});
