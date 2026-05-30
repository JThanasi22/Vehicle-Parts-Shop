import { z } from 'zod';

export const updateOrderStatusSchema = z.object({
  status: z.enum(['CREATED', 'PAID', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
});

export { updateAppointmentStatusSchema } from '../appointments/schemas.js';

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  role: z.enum(['CUSTOMER', 'ADMIN', 'OPERATOR', 'SERVICE']).optional(),
  discountTierId: z.number().int().positive().nullable().optional(),
  warehouseId: z.number().int().positive().nullable().optional(),
});

export const updateUserSchema = z.object({
  role: z.enum(['CUSTOMER', 'ADMIN', 'OPERATOR', 'SERVICE']).optional(),
  isActive: z.boolean().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  password: z.string().min(8).optional(),
  discountTierId: z.number().int().positive().nullable().optional(),
  warehouseId: z.number().int().positive().nullable().optional(),
});

export const createWarehouseSchema = z.object({
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(120),
  address: z.string().max(200).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const updateWarehouseSchema = createWarehouseSchema.partial();

export const createPartSchema = z.object({
  sku: z.string().min(1).max(60),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  categoryId: z.number().int().positive(),
  manufacturer: z.string().optional(),
  basePrice: z.number().positive(),
  minQty: z.number().int().min(0).optional(),
  weightKg: z.number().optional(),
  specs: z.record(z.unknown()).optional(),
  isActive: z.boolean().optional(),
});

export const updatePartSchema = createPartSchema.partial();

export const createCategorySchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  parentId: z.number().int().positive().nullable().optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  parentId: z.number().int().positive().nullable().optional(),
});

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

export const createDiscountTierSchema = z.object({
  code: z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/),
  label: z.string().min(1).max(80),
  percent: z.number().min(0).max(100),
  minYearlySpend: z.number().min(0),
});

export const updateDiscountTierSchema = z.object({
  label: z.string().optional(),
  percent: z.number().min(0).max(100).optional(),
  minYearlySpend: z.number().min(0).optional(),
});

export const updateVolumeBonusSchema = z
  .object({
    threshold: z.number().min(0).optional(),
    step: z.number().positive().optional(),
    maxPercent: z.number().min(0).max(100).optional(),
    maxTotalPercent: z.number().min(0).max(100).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'No fields to update' });

export const createApiKeySchema = z.object({
  label: z.string().min(1).max(80),
  scopes: z.array(z.string()).min(1),
});
