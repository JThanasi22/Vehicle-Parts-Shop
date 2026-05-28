import { z } from 'zod';

export const updateOrderStatusSchema = z.object({
  status: z.enum(['CREATED', 'PAID', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
});

export const updateUserSchema = z.object({
  role: z.enum(['CUSTOMER', 'ADMIN', 'OPERATOR', 'SERVICE']).optional(),
  isActive: z.boolean().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
});

export const createPartSchema = z.object({
  sku: z.string().min(1).max(60),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  categoryId: z.number().int().positive(),
  manufacturer: z.string().optional(),
  basePrice: z.number().positive(),
  weightKg: z.number().optional(),
  specs: z.record(z.unknown()).optional(),
  isActive: z.boolean().optional(),
});

export const updatePartSchema = createPartSchema.partial();

export const updateInventorySchema = z.object({
  quantity: z.number().int().min(0),
});

export const createShippingZoneSchema = z.object({
  name: z.string().min(1).max(80),
  baseFee: z.number().min(0),
  perKmFee: z.number().min(0),
  maxKm: z.number().positive().nullable().optional(),
});

export const updateShippingZoneSchema = createShippingZoneSchema.partial();

export const updateDiscountTierSchema = z.object({
  label: z.string().optional(),
  percent: z.number().min(0).max(100).optional(),
  minYearlySpend: z.number().min(0).optional(),
});

export const createApiKeySchema = z.object({
  label: z.string().min(1).max(80),
  scopes: z.array(z.string()).min(1),
});
