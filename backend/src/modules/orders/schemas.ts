import { z } from 'zod';

export const createOrderSchema = z.object({
  shippingAddressId: z.number().int().positive(),
  warehouseId: z.number().int().positive().optional(),
  items: z.array(
    z.object({
      partId: z.number().int().positive(),
      quantity: z.number().int().positive(),
    }),
  ).min(1),
});
