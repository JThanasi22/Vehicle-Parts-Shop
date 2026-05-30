import request from 'supertest';
import bcrypt from 'bcrypt';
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

describeIfMongo('admin integration', () => {
  let app: ReturnType<typeof createApp>;
  let mongoReady = false;
  let adminToken = '';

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
    const hash = await bcrypt.hash('Admin12345!', 4);
    await db.collection(COLLECTIONS.users).insertOne({
      id: 2,
      email: 'admin@test.al',
      password_hash: hash,
      role: 'ADMIN',
      first_name: 'Admin',
      last_name: 'Test',
      phone: null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@test.al',
      password: 'Admin12345!',
    });
    adminToken = login.body.accessToken;
  });

  afterAll(async () => {
    if (mongoReady) await disconnectTestDb();
  });

  it('returns stats for admin', async () => {
    if (!mongoReady) return;
    const res = await request(app)
      .get('/api/v1/admin/stats/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('ordersToday');
  });

  it('forbids customer from admin routes', async () => {
    if (!mongoReady) return;
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'test@example.com',
      password: 'Test12345!',
    });
    const res = await request(app)
      .get('/api/v1/admin/stats/overview')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(res.status).toBe(403);
  });

  it('lists discount tiers', async () => {
    if (!mongoReady) return;
    const res = await request(app)
      .get('/api/v1/admin/discount-tiers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('manages categories and lists category on parts', async () => {
    if (!mongoReady) return;
    const listRes = await request(app)
      .get('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((c: { slug: string }) => c.slug === 'frena')).toBe(true);

    const createRes = await request(app)
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Kategori' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.slug).toBe('test-kategori');

    const partsRes = await request(app)
      .get('/api/v1/admin/parts')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(partsRes.status).toBe(200);
    expect(partsRes.body.items[0].categoryName).toBe('Frena');
    expect(partsRes.body.items[0].minQty).toBe(5);

    const filtered = await request(app)
      .get('/api/v1/admin/parts')
      .query({ q: 'BRK', categoryId: 1, isActive: 'true' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.items.length).toBeGreaterThan(0);
    expect(filtered.body.items.every((p: { isActive: boolean }) => p.isActive)).toBe(true);

    const deleteCategoryWithParts = await request(app)
      .delete('/api/v1/admin/categories/1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteCategoryWithParts.status).toBe(204);

    const partsAfterCategoryDelete = await request(app)
      .get('/api/v1/admin/parts')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(partsAfterCategoryDelete.body.items[0].isActive).toBe(false);

    const deleteOk = await request(app)
      .delete(`/api/v1/admin/categories/${createRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteOk.status).toBe(204);
  });

  it('creates and deletes users', async () => {
    if (!mongoReady) return;
    const createRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'newuser@test.al',
        password: 'NewUser123!',
        firstName: 'New',
        lastName: 'User',
        role: 'OPERATOR',
        warehouseId: 1,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.email).toBe('newuser@test.al');
    expect(createRes.body.role).toBe('OPERATOR');
    expect(createRes.body.warehouseId).toBe(1);

    const duplicateRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'newuser@test.al',
        password: 'NewUser123!',
        firstName: 'Dup',
        lastName: 'User',
      });
    expect(duplicateRes.status).toBe(409);

    const deleteRes = await request(app)
      .delete(`/api/v1/admin/users/${createRes.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(204);

    const db = getDb();
    const deleted = await db.collection(COLLECTIONS.users).findOne({ id: createRes.body.id });
    expect(deleted).toBeNull();
  });

  it('blocks deleting user with orders', async () => {
    if (!mongoReady) return;
    const db = getDb();
    await db.collection(COLLECTIONS.orders).insertOne({
      id: 1,
      user_id: 1,
      status: 'CREATED',
      warehouse_id: 1,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const res = await request(app)
      .delete('/api/v1/admin/users/1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
  });

  it('allows operator on orders but not api keys', async () => {
    if (!mongoReady) return;
    const db = getDb();
    const hash = await bcrypt.hash('Op12345!', 4);
    await db.collection(COLLECTIONS.users).insertOne({
      id: 3,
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
    const opToken = login.body.accessToken;

    const ordersRes = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${opToken}`);
    expect(ordersRes.status).toBe(200);

    const keysRes = await request(app)
      .get('/api/v1/admin/api-keys')
      .set('Authorization', `Bearer ${opToken}`);
    expect(keysRes.status).toBe(403);
  });
});
