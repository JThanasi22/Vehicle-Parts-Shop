import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { AppError } from '../../types/index.js';

function serializeAddress(doc: Record<string, unknown>) {
  return {
    id: doc.id,
    userId: doc.user_id,
    label: doc.label,
    line1: doc.line1,
    city: doc.city,
    postalCode: doc.postal_code,
    countryCode: doc.country_code,
    latitude: doc.latitude,
    longitude: doc.longitude,
    isDefault: doc.is_default,
    createdAt: (doc.created_at as Date).toISOString(),
  };
}

export async function listAddresses(userId: number) {
  const db = getDb();
  const items = await db
    .collection(COLLECTIONS.addresses)
    .find({ user_id: userId })
    .sort({ is_default: -1, created_at: -1 })
    .toArray();
  return items.map(serializeAddress);
}

export async function createAddress(
  userId: number,
  input: {
    label?: string;
    line1: string;
    city: string;
    postalCode?: string;
    countryCode?: string;
    latitude?: number;
    longitude?: number;
    isDefault?: boolean;
  },
) {
  const db = getDb();
  const id = await nextId('addresses');
  const now = new Date();

  if (input.isDefault) {
    await db
      .collection(COLLECTIONS.addresses)
      .updateMany({ user_id: userId }, { $set: { is_default: false } });
  }

  const doc = {
    id,
    user_id: userId,
    label: input.label ?? null,
    line1: input.line1,
    city: input.city,
    postal_code: input.postalCode ?? null,
    country_code: input.countryCode ?? 'AL',
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    is_default: input.isDefault ?? false,
    created_at: now,
  };

  await db.collection(COLLECTIONS.addresses).insertOne(doc);
  return serializeAddress(doc);
}

export async function updateAddress(
  userId: number,
  addressId: number,
  input: Partial<{
    label: string;
    line1: string;
    city: string;
    postalCode: string;
    countryCode: string;
    latitude: number;
    longitude: number;
    isDefault: boolean;
  }>,
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.addresses).findOne({
    id: addressId,
    user_id: userId,
  });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Address not found');
  }

  if (input.isDefault) {
    await db
      .collection(COLLECTIONS.addresses)
      .updateMany({ user_id: userId }, { $set: { is_default: false } });
  }

  const update: Record<string, unknown> = {};
  if (input.label !== undefined) update.label = input.label;
  if (input.line1 !== undefined) update.line1 = input.line1;
  if (input.city !== undefined) update.city = input.city;
  if (input.postalCode !== undefined) update.postal_code = input.postalCode;
  if (input.countryCode !== undefined) update.country_code = input.countryCode;
  if (input.latitude !== undefined) update.latitude = input.latitude;
  if (input.longitude !== undefined) update.longitude = input.longitude;
  if (input.isDefault !== undefined) update.is_default = input.isDefault;

  await db.collection(COLLECTIONS.addresses).updateOne({ id: addressId }, { $set: update });
  const updated = await db.collection(COLLECTIONS.addresses).findOne({ id: addressId });
  return serializeAddress(updated!);
}

export async function deleteAddress(userId: number, addressId: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.addresses).deleteOne({
    id: addressId,
    user_id: userId,
  });
  if (result.deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Address not found');
  }
}

export async function getAddressById(userId: number, addressId: number) {
  const db = getDb();
  const doc = await db.collection(COLLECTIONS.addresses).findOne({
    id: addressId,
    user_id: userId,
  });
  if (!doc) {
    throw new AppError(404, 'NOT_FOUND', 'Address not found');
  }
  return doc;
}
