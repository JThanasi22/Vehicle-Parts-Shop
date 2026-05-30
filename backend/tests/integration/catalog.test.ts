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

describeIfMongo('catalog integration', () => {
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

  it('lists parts with search query', async () => {
    if (!mongoReady) return;
    const res = await request(app).get('/api/v1/parts?q=disq');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
  });

  it('returns 404 for unknown part id', async () => {
    if (!mongoReady) return;
    const res = await request(app).get('/api/v1/parts/99999');
    expect(res.status).toBe(404);
  });

  it('lists categories', async () => {
    if (!mongoReady) return;
    const res = await request(app).get('/api/v1/categories');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
