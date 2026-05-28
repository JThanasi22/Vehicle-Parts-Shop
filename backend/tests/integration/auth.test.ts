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

describeIfMongo('auth integration', () => {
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
  });

  afterAll(async () => {
    if (mongoReady) {
      await disconnectTestDb();
    }
  });

  it('registers, logs in, refreshes, reads me, and logs out', async () => {
    if (!mongoReady) return;

    const registerRes = await request(app).post('/api/v1/auth/register').send({
      email: 'integration@example.com',
      password: 'Integration12345!',
      firstName: 'Integration',
      lastName: 'Test',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.accessToken).toBeTruthy();
    expect(registerRes.body.refreshToken).toBeTruthy();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'integration@example.com',
      password: 'Integration12345!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeTruthy();

    const refreshRes = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: loginRes.body.refreshToken,
    });

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${refreshRes.body.accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('integration@example.com');

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.accessToken}`)
      .send({ refreshToken: refreshRes.body.refreshToken });

    expect(logoutRes.status).toBe(204);
  });
});
