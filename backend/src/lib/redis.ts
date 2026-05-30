import { Redis, type RedisOptions } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let redis: Redis | null = null;
let redisDisabled = false;

function normalizeRedisUrl(url: string): string {
  const trimmed = url.trim();
  return trimmed.replace(/^redis-cli\s+-u\s+/i, '');
}

function resolveRedisUrl(url: string): { connectionUrl: string; options: RedisOptions } {
  const parsed = new URL(normalizeRedisUrl(url));
  const options: RedisOptions = {};
  if (parsed.hostname === 'localhost' || parsed.hostname === '::1') {
    options.family = 4;
    parsed.hostname = '127.0.0.1';
  }
  return { connectionUrl: parsed.toString(), options };
}

export function isRedisEnabled(): boolean {
  return Boolean(env.REDIS_URL?.trim());
}

export function createRedisClient(url?: string): Redis {
  const target = (url ?? env.REDIS_URL).trim();
  if (!target) {
    throw new Error('REDIS_URL is not set');
  }
  const { connectionUrl, options } = resolveRedisUrl(target);
  return new Redis(connectionUrl, {
    ...options,
    maxRetriesPerRequest: null,
  });
}

export function getRedis(): Redis | null {
  if (!isRedisEnabled() || redisDisabled) {
    return null;
  }

  if (!redis) {
    const { connectionUrl, options } = resolveRedisUrl(env.REDIS_URL);
    redis = new Redis(connectionUrl, {
      ...options,
      maxRetriesPerRequest: null,
      retryStrategy: () => null,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    redis.on('error', (err) => {
      logger.warn({ err }, 'Redis unavailable; running without cache');
      redisDisabled = true;
      void redis?.quit().catch(() => undefined);
      redis = null;
    });
    void redis.connect().catch(() => {
      redisDisabled = true;
      redis = null;
    });
  }

  if (redisDisabled || !redis || redis.status !== 'ready') {
    return null;
  }

  return redis;
}

export async function disconnectRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
  redisDisabled = false;
}
