import { createHash } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { COLLECTIONS, getDb } from '../db/client.js';
import { AppError } from '../types/index.js';

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function apiKeyAuth(requiredScopes: string[] = []) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawKey = req.headers['x-api-key'];
      if (!rawKey || typeof rawKey !== 'string') {
        next(new AppError(401, 'UNAUTHORIZED', 'API key required'));
        return;
      }

      const keyHash = hashApiKey(rawKey);
      const db = getDb();
      const apiKey = await db.collection(COLLECTIONS.api_keys).findOne({
        key_hash: keyHash,
        is_active: true,
      });

      if (!apiKey) {
        next(new AppError(401, 'UNAUTHORIZED', 'Invalid API key'));
        return;
      }

      const scopes = (apiKey.scopes as string[]) ?? [];
      for (const scope of requiredScopes) {
        if (!scopes.includes(scope)) {
          next(new AppError(403, 'FORBIDDEN', `Missing scope: ${scope}`));
          return;
        }
      }

      req.apiKey = {
        id: apiKey.id as number,
        ownerUserId: apiKey.owner_user_id as number,
        scopes,
      };

      void db
        .collection(COLLECTIONS.api_keys)
        .updateOne({ id: apiKey.id }, { $set: { last_used_at: new Date() } });

      next();
    } catch (err) {
      next(err);
    }
  };
}
