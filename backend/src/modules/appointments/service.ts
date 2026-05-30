import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { parsePagination, skipLimit } from '../../lib/pagination.js';
import { writeAuditLog } from '../../lib/audit.js';
import { enqueueSendAppointmentReportEmail } from '../../jobs/sendAppointmentReportEmail.js';
import { logger } from '../../config/logger.js';
import {
  normalizePartInspections,
  type VehiclePartInspectionInput,
} from '../../lib/vehicleInspection.js';
import { AppError } from '../../types/index.js';
import type { AppointmentStatus } from '../../types/index.js';

function serializePartInspections(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const row = item as Record<string, unknown>;
      return {
        partId: String(row.part_id ?? row.partId ?? ''),
        note: String(row.note ?? ''),
        condition: row.condition as 'OK' | 'ATTENTION' | 'REPLACED' | undefined,
      };
    })
    .filter((item) => item.partId && item.note);
}

function serializeAppointment(
  doc: Record<string, unknown>,
  extras?: {
    user?: Record<string, unknown> | null;
    vehicle?: Record<string, unknown> | null;
    serviceCenter?: Record<string, unknown> | null;
    serviceType?: Record<string, unknown> | null;
  },
) {
  const vehicle = extras?.vehicle;
  const serviceCenter = extras?.serviceCenter;
  const serviceType = extras?.serviceType;
  const user = extras?.user;

  return {
    id: doc.id,
    userId: doc.user_id,
    vehicleId: doc.vehicle_id,
    serviceCenterId: doc.service_center_id,
    serviceTypeId: doc.service_type_id,
    scheduledAt: (doc.scheduled_at as Date).toISOString(),
    status: doc.status,
    notes: (doc.notes as string | null) ?? null,
    completionNote: (doc.completion_note as string | null) ?? null,
    partInspections: serializePartInspections(doc.part_inspections),
    createdAt: (doc.created_at as Date).toISOString(),
    customerEmail: user ? (user.email as string) : undefined,
    customerName: user
      ? [user.first_name, user.last_name].filter(Boolean).join(' ') || (user.email as string)
      : undefined,
    serviceCenter: serviceCenter
      ? {
          id: serviceCenter.id,
          name: serviceCenter.name,
          address: serviceCenter.address,
          city: serviceCenter.city,
          latitude: serviceCenter.latitude,
          longitude: serviceCenter.longitude,
          phone: serviceCenter.phone,
        }
      : undefined,
    serviceType: serviceType
      ? {
          id: serviceType.id,
          code: serviceType.code,
          name: serviceType.name,
          defaultDurationMin: serviceType.default_duration_min,
        }
      : undefined,
    vehicle: vehicle
      ? {
          id: vehicle.id,
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year,
          vin: (vehicle.vin as string | null) ?? null,
          licensePlate: (vehicle.plate as string | null) ?? null,
        }
      : undefined,
  };
}

async function loadAppointmentExtras(
  docs: Record<string, unknown>[],
): Promise<Map<number, Parameters<typeof serializeAppointment>[1]>> {
  if (docs.length === 0) return new Map();

  const db = getDb();
  const userIds = [...new Set(docs.map((d) => d.user_id as number))];
  const vehicleIds = [...new Set(docs.map((d) => d.vehicle_id as number))];
  const centerIds = [...new Set(docs.map((d) => d.service_center_id as number))];
  const typeIds = [...new Set(docs.map((d) => d.service_type_id as number))];

  const [users, vehicles, centers, types] = await Promise.all([
    db.collection(COLLECTIONS.users).find({ id: { $in: userIds } }).toArray(),
    db.collection(COLLECTIONS.vehicles).find({ id: { $in: vehicleIds } }).toArray(),
    db.collection(COLLECTIONS.service_centers).find({ id: { $in: centerIds } }).toArray(),
    db.collection(COLLECTIONS.service_types).find({ id: { $in: typeIds } }).toArray(),
  ]);

  const userMap = new Map(users.map((u) => [u.id as number, u]));
  const vehicleMap = new Map(vehicles.map((v) => [v.id as number, v]));
  const centerMap = new Map(centers.map((c) => [c.id as number, c]));
  const typeMap = new Map(types.map((t) => [t.id as number, t]));

  const result = new Map<number, Parameters<typeof serializeAppointment>[1]>();
  for (const doc of docs) {
    result.set(doc.id as number, {
      user: userMap.get(doc.user_id as number) ?? null,
      vehicle: vehicleMap.get(doc.vehicle_id as number) ?? null,
      serviceCenter: centerMap.get(doc.service_center_id as number) ?? null,
      serviceType: typeMap.get(doc.service_type_id as number) ?? null,
    });
  }
  return result;
}

function isWorkingDay(date: Date): boolean {
  const day = date.getUTCDay();
  return day >= 1 && day <= 6;
}

function parseLocalTime(dateStr: string, time: string): Date {
  return new Date(`${dateStr}T${time}:00+02:00`);
}

export async function listAppointments(userId: number) {
  const db = getDb();
  const items = await db
    .collection(COLLECTIONS.appointments)
    .find({ user_id: userId })
    .sort({ scheduled_at: -1 })
    .toArray();
  const extras = await loadAppointmentExtras(items);
  return items.map((doc) => serializeAppointment(doc, extras.get(doc.id as number)));
}

export async function listAdminAppointments(query: {
  page?: number;
  pageSize?: number;
  status?: string;
  q?: string;
}) {
  const db = getDb();
  const pagination = parsePagination(query);
  const { skip, limit } = skipLimit(pagination);
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  if (query.q) {
    const regex = { $regex: query.q, $options: 'i' };
    const [matchingUsers, matchingVehicles] = await Promise.all([
      db
        .collection(COLLECTIONS.users)
        .find({
          $or: [{ email: regex }, { first_name: regex }, { last_name: regex }],
        })
        .project({ id: 1 })
        .toArray(),
      db
        .collection(COLLECTIONS.vehicles)
        .find({
          $or: [{ make: regex }, { model: regex }, { plate: regex }, { vin: regex }],
        })
        .project({ id: 1 })
        .toArray(),
    ]);
    const searchOr: Record<string, unknown>[] = [{ notes: regex }];
    const userIds = matchingUsers.map((u) => u.id as number);
    const vehicleIds = matchingVehicles.map((v) => v.id as number);
    if (userIds.length > 0) searchOr.push({ user_id: { $in: userIds } });
    if (vehicleIds.length > 0) searchOr.push({ vehicle_id: { $in: vehicleIds } });
    if (filter.status) {
      const status = filter.status;
      delete filter.status;
      filter.$and = [{ status }, { $or: searchOr }];
    } else {
      filter.$or = searchOr;
    }
  }

  const total = await db.collection(COLLECTIONS.appointments).countDocuments(filter);
  const items = await db
    .collection(COLLECTIONS.appointments)
    .find(filter)
    .sort({ scheduled_at: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

  const extras = await loadAppointmentExtras(items);
  return {
    items: items.map((doc) => serializeAppointment(doc, extras.get(doc.id as number))),
    page: pagination.page,
    pageSize: pagination.pageSize,
    total,
  };
}

export async function patchAppointmentStatus(
  appointmentId: number,
  status: AppointmentStatus,
  actorUserId?: number,
  options?: {
    completionNote?: string;
    partInspections?: VehiclePartInspectionInput[];
  },
) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.appointments).findOne({ id: appointmentId });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found');
  }

  const update: Record<string, unknown> = { status };
  if (status === 'DONE') {
    const note = options?.completionNote?.trim();
    if (!note) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Completion note is required');
    }
    update.completion_note = note;
    update.part_inspections = normalizePartInspections(options?.partInspections).map((p) => ({
      part_id: p.partId,
      note: p.note,
      ...(p.condition ? { condition: p.condition } : {}),
    }));
  }

  const result = await db.collection(COLLECTIONS.appointments).findOneAndUpdate(
    { id: appointmentId },
    { $set: update },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found');
  }

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'APPOINTMENT_STATUS_CHANGED',
    entity: 'appointments',
    entityId: String(appointmentId),
    metadata: { status, from: existing.status },
  });

  if (status === 'DONE' && existing.status !== 'DONE') {
    try {
      await enqueueSendAppointmentReportEmail(appointmentId);
    } catch (err) {
      logger.error({ err, appointmentId }, 'Failed to enqueue appointment report email job');
    }
  }

  const extras = await loadAppointmentExtras([result]);
  return serializeAppointment(result, extras.get(appointmentId));
}

export async function createAppointment(
  userId: number,
  input: {
    vehicleId: number;
    serviceCenterId: number;
    serviceTypeId: number;
    scheduledAt: string;
  },
) {
  const db = getDb();

  const vehicle = await db.collection(COLLECTIONS.vehicles).findOne({
    id: input.vehicleId,
    user_id: userId,
  });
  if (!vehicle) {
    throw new AppError(404, 'NOT_FOUND', 'Vehicle not found');
  }

  const center = await db.collection(COLLECTIONS.service_centers).findOne({
    id: input.serviceCenterId,
  });
  if (!center) {
    throw new AppError(404, 'NOT_FOUND', 'Service center not found');
  }

  const serviceType = await db.collection(COLLECTIONS.service_types).findOne({
    id: input.serviceTypeId,
  });
  if (!serviceType) {
    throw new AppError(404, 'NOT_FOUND', 'Service type not found');
  }

  const scheduledAt = new Date(input.scheduledAt);
  if (!isWorkingDay(scheduledAt)) {
    throw new AppError(400, 'INVALID_SLOT', 'Appointments only available Mon-Sat');
  }

  const durationMin = serviceType.default_duration_min as number;
  const endAt = new Date(scheduledAt.getTime() + durationMin * 60 * 1000);

  const openTime = new Date(scheduledAt);
  openTime.setUTCHours(7, 0, 0, 0);
  const closeTime = new Date(scheduledAt);
  closeTime.setUTCHours(16, 0, 0, 0);

  if (scheduledAt < openTime || endAt > closeTime) {
    throw new AppError(400, 'INVALID_SLOT', 'Outside working hours (09:00-18:00)');
  }

  const existingAppointments = await db.collection(COLLECTIONS.appointments).find({
    service_center_id: input.serviceCenterId,
    status: { $in: ['BOOKED', 'IN_PROGRESS'] },
    scheduled_at: { $lt: endAt },
  }).toArray();

  for (const appt of existingAppointments) {
    const apptStart = appt.scheduled_at as Date;
    const apptEnd = new Date(apptStart.getTime() + (appt.duration_min as number) * 60 * 1000);
    if (apptStart < endAt && apptEnd > scheduledAt) {
      throw new AppError(409, 'SLOT_TAKEN', 'Time slot is already booked');
    }
  }

  const id = await nextId('appointments');
  const doc = {
    id,
    user_id: userId,
    vehicle_id: input.vehicleId,
    service_center_id: input.serviceCenterId,
    service_type_id: input.serviceTypeId,
    scheduled_at: scheduledAt,
    duration_min: durationMin,
    status: 'BOOKED',
    notes: null,
    created_at: new Date(),
  };

  await db.collection(COLLECTIONS.appointments).insertOne(doc);
  const extras = await loadAppointmentExtras([doc]);
  return serializeAppointment(doc, extras.get(id));
}

export async function cancelAppointment(userId: number, appointmentId: number) {
  const db = getDb();
  const result = await db.collection(COLLECTIONS.appointments).findOneAndUpdate(
    { id: appointmentId, user_id: userId, status: { $in: ['BOOKED', 'IN_PROGRESS'] } },
    { $set: { status: 'CANCELLED' } },
    { returnDocument: 'after' },
  );
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found or already cancelled');
  }
  const extras = await loadAppointmentExtras([result]);
  return serializeAppointment(result, extras.get(appointmentId));
}

export async function getAvailableSlots(
  serviceCenterId: number,
  date: string,
  serviceTypeId: number,
): Promise<string[]> {
  const db = getDb();

  const serviceType = await db.collection(COLLECTIONS.service_types).findOne({ id: serviceTypeId });
  if (!serviceType) {
    throw new AppError(404, 'NOT_FOUND', 'Service type not found');
  }

  const durationMin = serviceType.default_duration_min as number;
  const dateObj = new Date(`${date}T12:00:00+02:00`);
  if (!isWorkingDay(dateObj)) {
    return [];
  }

  const existing = await db.collection(COLLECTIONS.appointments).find({
    service_center_id: serviceCenterId,
    status: { $in: ['BOOKED', 'IN_PROGRESS'] },
    scheduled_at: {
      $gte: parseLocalTime(date, '09:00'),
      $lt: parseLocalTime(date, '18:00'),
    },
  }).toArray();

  const slots: string[] = [];
  for (let hour = 9; hour < 18; hour++) {
    for (const minute of [0, 30]) {
      if (hour === 17 && minute > 0) continue;
      const slotStart = parseLocalTime(date, `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
      const slotEnd = new Date(slotStart.getTime() + durationMin * 60 * 1000);
      const closeTime = parseLocalTime(date, '18:00');
      if (slotEnd > closeTime) continue;

      let taken = false;
      for (const appt of existing) {
        const apptStart = appt.scheduled_at as Date;
        const apptEnd = new Date(apptStart.getTime() + (appt.duration_min as number) * 60 * 1000);
        if (apptStart < slotEnd && apptEnd > slotStart) {
          taken = true;
          break;
        }
      }

      if (!taken) {
        slots.push(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
      }
    }
  }

  return slots;
}

export async function listServiceCenters() {
  const db = getDb();
  const items = await db.collection(COLLECTIONS.service_centers).find().toArray();
  return items.map((c) => ({
    id: c.id,
    name: c.name,
    address: c.address,
    city: c.city,
    latitude: c.latitude,
    longitude: c.longitude,
    phone: c.phone,
  }));
}

export async function listServiceTypes() {
  const db = getDb();
  const items = await db.collection(COLLECTIONS.service_types).find().toArray();
  return items.map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    defaultDurationMin: t.default_duration_min,
  }));
}

export async function getServiceCenter(id: number) {
  const db = getDb();
  const center = await db.collection(COLLECTIONS.service_centers).findOne({ id });
  if (!center) {
    throw new AppError(404, 'NOT_FOUND', 'Service center not found');
  }
  return center;
}
