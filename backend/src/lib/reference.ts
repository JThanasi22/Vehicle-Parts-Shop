import { ClientSession } from 'mongodb';
import { COLLECTIONS, getDb } from '../db/client.js';

export async function nextId(
  name: string,
  session?: ClientSession,
): Promise<number> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.counters).findOneAndUpdate(
    { _id: name as unknown as import('mongodb').ObjectId },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session },
  );
  return result!.seq as number;
}

export async function nextReference(
  kind: string,
  session?: ClientSession,
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const db = getDb();
  const result = await db.collection(COLLECTIONS.reference_counters).findOneAndUpdate(
    { year, kind },
    { $inc: { last_value: 1 } },
    { upsert: true, returnDocument: 'after', session },
  );
  const seq = String(result!.last_value).padStart(6, '0');
  return `${kind}-${year}-${seq}`;
}

export function generateReference(kind: string): Promise<string> {
  return nextReference(kind);
}
