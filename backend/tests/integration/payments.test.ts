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

describeIfMongo('payments integration', () => {
  let app: ReturnType<typeof createApp>;
  let mongoReady = false;
  let accessToken = '';
  let orderId = 0;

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

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shippingAddressId: 1,
        warehouseId: 1,
        items: [{ partId: 1, quantity: 1 }],
      });
    orderId = orderRes.body.id;
  });

  afterAll(async () => {
    if (mongoReady) await disconnectTestDb();
  });

  it('confirms cash on pickup payment', async () => {
    if (!mongoReady) return;

    const res = await request(app)
      .post(`/api/v1/orders/${orderId}/pay-cash`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.method).toBe('cash_on_pickup');

    const db = getDb();
    const payment = await db.collection(COLLECTIONS.payments).findOne({ order_id: orderId });
    expect(payment?.provider).toBe('cash_on_pickup');
    expect(payment?.status).toBe('PENDING');
  });

  it('rejects pay when order is not CREATED', async () => {
    if (!mongoReady) return;

    const db = getDb();
    await db.collection(COLLECTIONS.orders).updateOne(
      { id: orderId },
      { $set: { status: 'CANCELLED' } },
    );

    const res = await request(app)
      .post(`/api/v1/orders/${orderId}/pay`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(400);
  });
});
