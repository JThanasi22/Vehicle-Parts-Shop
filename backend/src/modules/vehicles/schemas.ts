import { z } from 'zod';

export const createVehicleSchema = z.object({
  make: z.string().min(1).max(60),
  model: z.string().min(1).max(80),
  year: z.number().int().min(1900).max(2100),
  vin: z.string().max(20).optional(),
  plate: z.string().max(20).optional(),
});

export const updateVehicleSchema = createVehicleSchema.partial();
