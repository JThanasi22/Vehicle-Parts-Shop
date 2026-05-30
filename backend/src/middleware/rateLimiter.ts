import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { getRedis } from '../lib/redis.js';
import { AppError } from '../types/index.js';

const REFILL_PER_SEC = env.PUBLIC_API_RATE_LIMIT_PER_MIN / 60;
const CAPACITY = env.PUBLIC_API_RATE_LIMIT_PER_MIN * 2;

export async function rateLimiter(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.apiKey) {
    next();
    return;
  }

  const key = `rl:pubapi:${req.apiKey.id}`;
  const redis = getRedis();
  if (!redis) {
    next();
    return;
  }
  const now = Date.now() / 1000;

  const script = `
    local key = KEYS[1]
    local now = tonumber(ARGV[1])
    local refill = tonumber(ARGV[2])
    local capacity = tonumber(ARGV[3])
    local data = redis.call('HMGET', key, 'tokens', 'last')
    local tokens = tonumber(data[1]) or capacity
    local last = tonumber(data[2]) or now
    local delta = math.max(0, now - last)
    tokens = math.min(capacity, tokens + delta * refill)
    if tokens < 1 then
      local wait = math.ceil((1 - tokens) / refill)
      return {0, wait}
    end
    tokens = tokens - 1
    redis.call('HMSET', key, 'tokens', tokens, 'last', now)
    redis.call('EXPIRE', key, 120)
    return {1, 0}
  `;

  try {
    const result = (await redis.eval(script, 1, key, now, REFILL_PER_SEC, CAPACITY)) as [
      number,
      number,
    ];

    if (result[0] === 0) {
      res.setHeader('Retry-After', String(result[1]));
      next(new AppError(429, 'RATE_LIMITED', 'Rate limit exceeded'));
      return;
    }

    next();
  } catch {
    next();
  }
}
