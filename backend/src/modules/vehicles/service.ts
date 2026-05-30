import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { AppError } from '../../types/index.js';

function serializeVehicle(doc: Record<string, unknown>) {
  const plate = (doc.plate as string | null) ?? null;
  return {
    id: doc.id,
    userId: doc.user_id,
    make: doc.make,
    model: doc.model,
    year: doc.year,
    vin: (doc.vin as string | null) ?? null,
    plate,
    licensePlate: plate,
  };
}

export async function listVehicles(userId: number) {
  const db = getDb();
  const items = await db.collection(COLLECTIONS.vehicles).find({ user_id: userId }).toArray();
  return items.map(serializeVehicle);
}

export async function createVehicle(
  userId: number,
  input: { make: string; model: string; year: number; vin?: string; plate?: string },
) {
  const db = getDb();
  if (input.vin) {
    const existing = await db.collection(COLLECTIONS.vehicles).findOne({ vin: input.vin });
    if (existing) {
      throw new AppError(409, 'VIN_EXISTS', 'VIN already registered');
    }
  }

  const id = await nextId('vehicles');
  const doc = {
    id,
    user_id: userId,
    make: input.make,
    model: input.model,
    year: input.year,
    vin: input.vin ?? null,
    plate: input.plate ?? null,
  };

  await db.collection(COLLECTIONS.vehicles).insertOne(doc);
  return serializeVehicle(doc);
}

export async function updateVehicle(
  userId: number,
  vehicleId: number,
  input: Partial<{ make: string; model: string; year: number; vin: string; plate: string }>,
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.vehicles).findOne({
    id: vehicleId,
    user_id: userId,
  });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Vehicle not found');
  }

  if (input.vin && input.vin !== existing.vin) {
    const dup = await db.collection(COLLECTIONS.vehicles).findOne({ vin: input.vin });
    if (dup) {
      throw new AppError(409, 'VIN_EXISTS', 'VIN already registered');
    }
  }

  const update: Record<string, unknown> = {};
  if (input.make !== undefined) update.make = input.make;
  if (input.model !== undefined) update.model = input.model;
  if (input.year !== undefined) update.year = input.year;
  if (input.vin !== undefined) update.vin = input.vin;
  if (input.plate !== undefined) update.plate = input.plate;

  await db.collection(COLLECTIONS.vehicles).updateOne({ id: vehicleId }, { $set: update });
  const updated = await db.collection(COLLECTIONS.vehicles).findOne({ id: vehicleId });
  return serializeVehicle(updated!);
}

export async function deleteVehicle(userId: number, vehicleId: number): Promise<void> {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.vehicles).deleteOne({
    id: vehicleId,
    user_id: userId,
  });
  if (result.deletedCount === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Vehicle not found');
  }
}

export async function getVehicleById(userId: number, vehicleId: number) {
  const db = getDb();
  const doc = await db.collection(COLLECTIONS.vehicles).findOne({
    id: vehicleId,
    user_id: userId,
  });
  if (!doc) {
    throw new AppError(404, 'NOT_FOUND', 'Vehicle not found');
  }
  return doc;
}
