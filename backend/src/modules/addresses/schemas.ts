import { z } from 'zod';

export const createAddressSchema = z.object({
  label: z.string().max(50).optional(),
  line1: z.string().min(1).max(255),
  city: z.string().min(1).max(100),
  postalCode: z.string().max(20).optional(),
  countryCode: z.string().length(2).default('AL'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = createAddressSchema.partial();
