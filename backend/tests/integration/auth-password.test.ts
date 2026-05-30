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

describeIfMongo('password reset integration', () => {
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
  });

  afterAll(async () => {
    if (mongoReady) await disconnectTestDb();
  });

  it('resets password with valid token', async () => {
    if (!mongoReady) return;

    await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'test@example.com',
    });

    const db = getDb();
    const tokenDoc = await db.collection(COLLECTIONS.password_reset_tokens).findOne({ user_id: 1 });
    expect(tokenDoc).toBeTruthy();

    const rawToken = 'a'.repeat(64);
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    await db.collection(COLLECTIONS.password_reset_tokens).updateOne(
      { user_id: 1 },
      { $set: { token_hash: tokenHash } },
    );

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: rawToken,
      password: 'NewTest12345!',
    });
    expect(resetRes.status).toBe(204);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'test@example.com',
      password: 'NewTest12345!',
    });
    expect(loginRes.status).toBe(200);
  });
});
