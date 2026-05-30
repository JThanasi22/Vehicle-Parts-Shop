import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  clearDatabase,
  connectTestDb,
  disconnectTestDb,
  isMongoAvailable,
  seedMinimalFixtures,
} from '../helpers/setup.js';

const mongoUri = process.env.MONGODB_URI ?? '';
const describeIfMongo = mongoUri ? describe : describe.skip;

describeIfMongo('addresses and vehicles integration', () => {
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
    if (mongoReady) await disconnectTestDb();
  });

  it('lists and creates addresses', async () => {
    if (!mongoReady) return;

    const list = await request(app)
      .get('/api/v1/addresses')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body.length).toBeGreaterThan(0);

    const created = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        label: 'Punë',
        line1: 'Rruga e Elbasanit 50',
        city: 'Tirana',
        postalCode: '1001',
        countryCode: 'AL',
        latitude: 41.33,
        longitude: 19.82,
        isDefault: false,
      });
    expect(created.status).toBe(201);
    expect(created.body.city).toBe('Tirana');
  });

  it('creates and lists vehicles', async () => {
    if (!mongoReady) return;

    const created = await request(app)
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        make: 'Toyota',
        model: 'Corolla',
        year: 2020,
        plate: 'TR 99 ZZ',
      });
    expect(created.status).toBe(201);

    const list = await request(app)
      .get('/api/v1/vehicles')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body.some((v: { make: string }) => v.make === 'Toyota')).toBe(true);
  });
});
