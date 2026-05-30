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

describeIfMongo('appointments integration', () => {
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
    const db = getDb();
    await db.collection(COLLECTIONS.service_centers).insertOne({
      id: 1,
      name: 'Test Center',
      address: 'Addr',
      city: 'Tirana',
      latitude: 41.3275,
      longitude: 19.8187,
      phone: '+355000',
    });
    await db.collection(COLLECTIONS.service_types).insertOne({
      id: 1,
      code: 'LARJE',
      name: 'Larje',
      default_duration_min: 30,
    });
    await db.collection(COLLECTIONS.vehicles).insertOne({
      id: 1,
      user_id: 1,
      make: 'VW',
      model: 'Golf',
      year: 2018,
      vin: null,
      plate: 'TR 1',
    });
    await db.collection(COLLECTIONS.counters).updateOne(
      { _id: 'service_centers' as unknown as import('mongodb').ObjectId },
      { $set: { seq: 1 } },
      { upsert: true },
    );
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'test@example.com',
      password: 'Test12345!',
    });
    accessToken = login.body.accessToken;
  });

  afterAll(async () => {
    if (mongoReady) await disconnectTestDb();
  });

  it('lists service centers publicly', async () => {
    if (!mongoReady) return;
    const res = await request(app).get('/api/v1/service-centers');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('books an appointment', async () => {
    if (!mongoReady) return;
    const scheduledAt = new Date();
    while (scheduledAt.getUTCDay() === 0) {
      scheduledAt.setUTCDate(scheduledAt.getUTCDate() + 1);
    }
    scheduledAt.setUTCDate(scheduledAt.getUTCDate() + 7);
    scheduledAt.setUTCHours(8, 0, 0, 0);
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        vehicleId: 1,
        serviceCenterId: 1,
        serviceTypeId: 1,
        scheduledAt: scheduledAt.toISOString(),
      });
    expect(res.status).toBe(201);
  });

  it('lists appointments for admin staff', async () => {
    if (!mongoReady) return;
    const scheduledAt = new Date();
    while (scheduledAt.getUTCDay() === 0) {
      scheduledAt.setUTCDate(scheduledAt.getUTCDate() + 1);
    }
    scheduledAt.setUTCDate(scheduledAt.getUTCDate() + 7);
    scheduledAt.setUTCHours(8, 0, 0, 0);

    await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        vehicleId: 1,
        serviceCenterId: 1,
        serviceTypeId: 1,
        scheduledAt: scheduledAt.toISOString(),
      });

    const db = getDb();
    const hash = await import('bcrypt').then((m) => m.default.hash('Op12345!', 4));
    await db.collection(COLLECTIONS.users).insertOne({
      id: 2,
      email: 'operator@test.al',
      password_hash: hash,
      role: 'OPERATOR',
      first_name: 'Op',
      last_name: 'User',
      phone: null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'operator@test.al',
      password: 'Op12345!',
    });

    const list = await request(app)
      .get('/api/v1/admin/appointments')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body.items.length).toBeGreaterThan(0);
    expect(list.body.items[0].customerEmail).toBe('test@example.com');
  });
});
