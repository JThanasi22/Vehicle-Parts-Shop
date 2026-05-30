import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';

const users: Record<string, unknown>[] = [];
const profiles: Record<string, unknown>[] = [];
const refreshTokens: Record<string, unknown>[] = [];
const auditLogs: Record<string, unknown>[] = [];
let nextUserId = 1;
let auditSeq = 0;

const dbMock = {
  collection: (name: string) => {
    if (name === 'users') {
      return {
        findOne: jest.fn(async (query: { email?: string; id?: number }) => {
          if (query.email) return users.find((u) => u.email === query.email) ?? null;
          if (query.id != null) return users.find((u) => u.id === query.id) ?? null;
          return null;
        }),
        insertOne: jest.fn(async (doc: Record<string, unknown>) => {
          users.push(doc);
        }),
      };
    }
    if (name === 'customer_profiles') {
      return {
        findOne: jest.fn(async (query: { user_id?: number }) =>
          profiles.find((p) => p.user_id === query.user_id) ?? null,
        ),
        insertOne: jest.fn(async (doc: Record<string, unknown>) => {
          profiles.push(doc);
        }),
      };
    }
    if (name === 'refresh_tokens') {
      return {
        findOne: jest.fn(async (query: { user_id?: number; token_hash?: string }) =>
          refreshTokens.find(
            (t) => t.user_id === query.user_id && t.token_hash === query.token_hash,
          ) ?? null,
        ),
        insertOne: jest.fn(async (doc: Record<string, unknown>) => {
          refreshTokens.push(doc);
        }),
        deleteOne: jest.fn(async (query: { _id?: unknown; user_id?: number; token_hash?: string }) => {
          const idx = refreshTokens.findIndex((t) => {
            if (query._id && t._id !== query._id) return false;
            if (query.user_id != null && t.user_id !== query.user_id) return false;
            if (query.token_hash && t.token_hash !== query.token_hash) return false;
            return true;
          });
          if (idx >= 0) refreshTokens.splice(idx, 1);
          return { deletedCount: idx >= 0 ? 1 : 0 };
        }),
        deleteMany: jest.fn(async (query: { user_id?: number }) => {
          const before = refreshTokens.length;
          for (let i = refreshTokens.length - 1; i >= 0; i -= 1) {
            if (refreshTokens[i]!.user_id === query.user_id) {
              refreshTokens.splice(i, 1);
            }
          }
          return { deletedCount: before - refreshTokens.length };
        }),
      };
    }
    if (name === 'discount_tiers') {
      return {
        findOne: jest.fn(async () => null),
      };
    }
    if (name === 'audit_logs') {
      return {
        insertOne: jest.fn(async (doc: Record<string, unknown>) => {
          auditLogs.push(doc);
        }),
      };
    }
    if (name === 'counters') {
      return {
        findOneAndUpdate: jest.fn(async () => ({ seq: ++auditSeq })),
      };
    }
    throw new Error(`Unexpected collection ${name}`);
  },
};

jest.unstable_mockModule('../../db/client.js', () => ({
  COLLECTIONS: {
    users: 'users',
    customer_profiles: 'customer_profiles',
    refresh_tokens: 'refresh_tokens',
    discount_tiers: 'discount_tiers',
    audit_logs: 'audit_logs',
    counters: 'counters',
    password_reset_tokens: 'password_reset_tokens',
  },
  getDb: () => dbMock,
}));

jest.unstable_mockModule('../../lib/reference.js', () => ({
  nextId: jest.fn(async () => nextUserId++),
}));

const authService = await import('./service.js');

describe('auth service', () => {
  beforeEach(() => {
    users.length = 0;
    profiles.length = 0;
    refreshTokens.length = 0;
    nextUserId = 1;
  });

  it('registers a new user and returns tokens', async () => {
    const result = await authService.register({
      email: 'new@example.com',
      password: 'Secure12345!',
      firstName: 'New',
      lastName: 'User',
    });

    expect(result.user.email).toBe('new@example.com');
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(users).toHaveLength(1);
    expect(profiles).toHaveLength(1);
  });

  it('rejects duplicate email on register', async () => {
    await authService.register({
      email: 'dup@example.com',
      password: 'Secure12345!',
      firstName: 'First',
      lastName: 'User',
    });

    await expect(
      authService.register({
        email: 'dup@example.com',
        password: 'Other12345!',
        firstName: 'Second',
        lastName: 'User',
      }),
    ).rejects.toMatchObject({ code: 'EMAIL_EXISTS', statusCode: 409 });
  });

  it('logs in with valid credentials', async () => {
    const passwordHash = await bcrypt.hash('Klient12345!', 4);
    users.push({
      id: 1,
      email: 'klient@example.com',
      password_hash: passwordHash,
      role: 'CUSTOMER',
      first_name: 'Klient',
      last_name: 'Demo',
      phone: null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const result = await authService.login('klient@example.com', 'Klient12345!');

    expect(result.user.email).toBe('klient@example.com');
    expect(result.accessToken).toBeTruthy();
  });

  it('rejects login with bad password', async () => {
    const passwordHash = await bcrypt.hash('Klient12345!', 4);
    users.push({
      id: 1,
      email: 'klient@example.com',
      password_hash: passwordHash,
      role: 'CUSTOMER',
      first_name: 'Klient',
      last_name: 'Demo',
      phone: null,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    await expect(authService.login('klient@example.com', 'WrongPassword!')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      statusCode: 401,
    });
  });
});
