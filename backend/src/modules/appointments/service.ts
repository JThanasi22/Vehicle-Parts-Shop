import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { AppError } from '../../types/index.js';

function serializeAppointment(doc: Record<string, unknown>) {
  return {
    id: doc.id,
    userId: doc.user_id,
    vehicleId: doc.vehicle_id,
    serviceCenterId: doc.service_center_id,
    serviceTypeId: doc.service_type_id,
    scheduledAt: (doc.scheduled_at as Date).toISOString(),
    status: doc.status,
    notes: doc.notes,
    createdAt: (doc.created_at as Date).toISOString(),
  };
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
  return items.map(serializeAppointment);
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
  return serializeAppointment(doc);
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
  return serializeAppointment(result);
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
