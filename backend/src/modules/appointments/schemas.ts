import { z } from 'zod';

export const createAppointmentSchema = z.object({
  vehicleId: z.number().int().positive(),
  serviceCenterId: z.number().int().positive(),
  serviceTypeId: z.number().int().positive(),
  scheduledAt: z.string().datetime(),
});
