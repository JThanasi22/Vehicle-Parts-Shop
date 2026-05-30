import { COLLECTIONS, getDb } from '../db/client.js';
import { nextId } from './reference.js';

export async function writeAuditLog(input: {
  userId?: number | null;
  action: string;
  entity: string;
  entityId?: string | null;
  ip?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const db = getDb();
  const id = await nextId('audit_logs');
  await db.collection(COLLECTIONS.audit_logs).insertOne({
    id,
    user_id: input.userId ?? null,
    action: input.action,
    entity: input.entity,
    entity_id: input.entityId ?? null,
    ip: input.ip ?? null,
    metadata: input.metadata ?? null,
    created_at: new Date(),
  });
}

export function clientIp(req: { ip?: string; headers?: Record<string, unknown> }): string | null {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0]?.trim() ?? null;
  }
  return req.ip ?? null;
}
