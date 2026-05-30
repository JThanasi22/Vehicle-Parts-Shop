import { z } from 'zod';

const vehicleBodySchema = z.object({
  make: z.string().min(1).max(60),
  model: z.string().min(1).max(80),
  year: z.coerce.number().int().min(1900).max(2100),
  vin: z.string().max(20).nullish(),
  plate: z.string().max(20).nullish(),
  licensePlate: z.string().max(20).nullish(),
});

type VehicleBody = z.infer<typeof vehicleBodySchema>;

function normalizeVehicleInput(input: Partial<VehicleBody>) {
  const out: Partial<{ make: string; model: string; year: number; vin?: string; plate?: string }> = {};
  if (input.make !== undefined) out.make = input.make;
  if (input.model !== undefined) out.model = input.model;
  if (input.year !== undefined) out.year = input.year;
  if (input.vin !== undefined) out.vin = input.vin || undefined;
  if (input.plate !== undefined || input.licensePlate !== undefined) {
    out.plate = (input.plate ?? input.licensePlate) || undefined;
  }
  return out;
}

export const createVehicleSchema = vehicleBodySchema.transform((input) =>
  normalizeVehicleInput(input) as {
    make: string;
    model: string;
    year: number;
    vin?: string;
    plate?: string;
  },
);

export const updateVehicleSchema = vehicleBodySchema.partial().transform(normalizeVehicleInput);
