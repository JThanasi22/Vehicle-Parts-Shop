import { z } from 'zod';
import { VEHICLE_INSPECTION_PART_IDS } from '../../lib/vehicleInspection.js';

export const createAppointmentSchema = z.object({
  vehicleId: z.number().int().positive(),
  serviceCenterId: z.number().int().positive(),
  serviceTypeId: z.number().int().positive(),
  scheduledAt: z.string().datetime(),
});

const partInspectionSchema = z.object({
  partId: z.enum(VEHICLE_INSPECTION_PART_IDS as unknown as [string, ...string[]]),
  note: z.string().trim().min(1).max(500),
  condition: z.enum(['OK', 'ATTENTION', 'REPLACED']).optional(),
});

export const updateAppointmentStatusSchema = z
  .object({
    status: z.enum(['BOOKED', 'IN_PROGRESS', 'DONE', 'CANCELLED']),
    completionNote: z.string().trim().max(2000).optional(),
    partInspections: z.array(partInspectionSchema).max(VEHICLE_INSPECTION_PART_IDS.length).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'DONE' && !data.completionNote?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['completionNote'],
        message: 'Completion note is required when marking appointment as done',
      });
    }
  });
