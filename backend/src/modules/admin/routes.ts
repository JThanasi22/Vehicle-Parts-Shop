import { Router } from 'express';
import type { Role } from '../../types/index.js';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../../middleware/requireAuth.js';
import * as adminService from './service.js';
import * as appointmentService from '../appointments/service.js';
import * as discountService from '../discounts/service.js';
import {
  updateOrderStatusSchema,
  updateAppointmentStatusSchema,
  createUserSchema,
  updateUserSchema,
  createPartSchema,
  updatePartSchema,
  createCategorySchema,
  updateCategorySchema,
  updateInventorySchema,
  createWarehouseSchema,
  updateWarehouseSchema,
  createShippingZoneSchema,
  updateShippingZoneSchema,
  createDiscountTierSchema,
  updateDiscountTierSchema,
  updateVolumeBonusSchema,
  createApiKeySchema,
} from './schemas.js';

const adminOnly = requireRole('ADMIN');
const opsStaff = requireRole('ADMIN', 'OPERATOR');
const orderStaff = requireRole('ADMIN', 'OPERATOR', 'SERVICE');

export const adminRouter = Router();

adminRouter.use(requireAuth);

adminRouter.get(
  '/stats/overview',
  opsStaff,
  asyncHandler(async (req, res) => {
    const stats = await adminService.getStatsOverview({
      id: req.user!.id,
      role: req.user!.role,
    });
    res.json(stats);
  }),
);

adminRouter.get(
  '/stats/dashboard',
  opsStaff,
  asyncHandler(async (req, res) => {
    const data = await adminService.getDashboardData({
      id: req.user!.id,
      role: req.user!.role,
    });
    res.json(data);
  }),
);

adminRouter.get(
  '/orders',
  orderStaff,
  asyncHandler(async (req, res) => {
    const result = await adminService.listAdminOrders(
      {
        page: req.query.page ? Number(req.query.page) : undefined,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
        status: req.query.status as string | undefined,
        q: req.query.q as string | undefined,
      },
      { id: req.user!.id, role: req.user!.role },
    );
    res.json(result);
  }),
);

adminRouter.get(
  '/orders/:id',
  orderStaff,
  asyncHandler(async (req, res) => {
    const order = await adminService.getAdminOrderDetail(Number(req.params.id), {
      id: req.user!.id,
      role: req.user!.role,
    });
    res.json(order);
  }),
);

adminRouter.patch(
  '/orders/:id/status',
  orderStaff,
  validate(updateOrderStatusSchema),
  asyncHandler(async (req, res) => {
    const order = await adminService.patchOrderStatus(
      Number(req.params.id),
      req.body.status,
      req.user!.id,
    );
    res.json(order);
  }),
);

adminRouter.post(
  '/orders/:id/invoice',
  orderStaff,
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.id);
    const force = req.query.force === '1' || req.query.force === 'true';
    const invoiceService = await import('../invoices/service.js');
    if (force) {
      const invoice = await invoiceService.regenerateInvoice(orderId);
      res.json({ ok: true, invoice });
      return;
    }
    await invoiceService.ensureInvoiceForPaidOrder(orderId);
    res.json({ ok: true });
  }),
);

adminRouter.get(
  '/appointments',
  orderStaff,
  asyncHandler(async (req, res) => {
    const result = await appointmentService.listAdminAppointments({
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      status: req.query.status as string | undefined,
      q: req.query.q as string | undefined,
    });
    res.json(result);
  }),
);

adminRouter.patch(
  '/appointments/:id/status',
  orderStaff,
  validate(updateAppointmentStatusSchema),
  asyncHandler(async (req, res) => {
    const item = await appointmentService.patchAppointmentStatus(
      Number(req.params.id),
      req.body.status,
      req.user!.id,
      {
        completionNote: req.body.completionNote,
        partInspections: req.body.partInspections,
      },
    );
    res.json(item);
  }),
);

adminRouter.get(
  '/users',
  adminOnly,
  asyncHandler(async (req, res) => {
    const isActiveParam = req.query.isActive as string | undefined;
    const result = await adminService.listUsers({
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      q: req.query.q as string | undefined,
      role: req.query.role as Role | undefined,
      isActive:
        isActiveParam === 'true' ? true : isActiveParam === 'false' ? false : undefined,
    });
    res.json(result);
  }),
);

adminRouter.post(
  '/users',
  adminOnly,
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const user = await adminService.createUser(req.body, req.user!.id);
    res.status(201).json(user);
  }),
);

adminRouter.patch(
  '/users/:id',
  adminOnly,
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const user = await adminService.patchUser(Number(req.params.id), req.body, req.user!.id);
    res.json(user);
  }),
);

adminRouter.delete(
  '/users/:id',
  adminOnly,
  asyncHandler(async (req, res) => {
    await adminService.deleteUser(Number(req.params.id), req.user!.id);
    res.status(204).send();
  }),
);

adminRouter.get(
  '/parts',
  opsStaff,
  asyncHandler(async (req, res) => {
    const isActiveParam = req.query.isActive as string | undefined;
    const result = await adminService.listAdminParts({
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      q: req.query.q as string | undefined,
      categoryId: req.query.categoryId ? Number(req.query.categoryId) : undefined,
      isActive:
        isActiveParam === 'true' ? true : isActiveParam === 'false' ? false : undefined,
    });
    res.json(result);
  }),
);

adminRouter.post(
  '/parts',
  opsStaff,
  validate(createPartSchema),
  asyncHandler(async (req, res) => {
    const part = await adminService.createPart(req.body, req.user!.id);
    res.status(201).json(part);
  }),
);

adminRouter.patch(
  '/parts/:id',
  opsStaff,
  validate(updatePartSchema),
  asyncHandler(async (req, res) => {
    const part = await adminService.updatePart(Number(req.params.id), req.body, req.user!.id);
    res.json(part);
  }),
);

adminRouter.delete(
  '/parts/:id',
  adminOnly,
  asyncHandler(async (req, res) => {
    await adminService.deletePart(Number(req.params.id), req.user!.id);
    res.status(204).send();
  }),
);

adminRouter.get(
  '/categories',
  opsStaff,
  asyncHandler(async (_req, res) => {
    const categories = await adminService.listAdminCategories();
    res.json(categories);
  }),
);

adminRouter.post(
  '/categories',
  adminOnly,
  validate(createCategorySchema),
  asyncHandler(async (req, res) => {
    const category = await adminService.createCategory(req.body, req.user!.id);
    res.status(201).json(category);
  }),
);

adminRouter.patch(
  '/categories/:id',
  adminOnly,
  validate(updateCategorySchema),
  asyncHandler(async (req, res) => {
    const category = await adminService.updateCategory(
      Number(req.params.id),
      req.body,
      req.user!.id,
    );
    res.json(category);
  }),
);

adminRouter.delete(
  '/categories/:id',
  adminOnly,
  asyncHandler(async (req, res) => {
    await adminService.deleteCategory(Number(req.params.id), req.user!.id);
    res.status(204).send();
  }),
);

adminRouter.get(
  '/warehouses',
  opsStaff,
  asyncHandler(async (_req, res) => {
    const warehouses = await adminService.listWarehouses();
    res.json(warehouses);
  }),
);

adminRouter.post(
  '/warehouses',
  adminOnly,
  validate(createWarehouseSchema),
  asyncHandler(async (req, res) => {
    const warehouse = await adminService.createWarehouse(req.body, req.user!.id);
    res.status(201).json(warehouse);
  }),
);

adminRouter.patch(
  '/warehouses/:id',
  adminOnly,
  validate(updateWarehouseSchema),
  asyncHandler(async (req, res) => {
    const warehouse = await adminService.updateWarehouse(
      Number(req.params.id),
      req.body,
      req.user!.id,
    );
    res.json(warehouse);
  }),
);

adminRouter.delete(
  '/warehouses/:id',
  adminOnly,
  asyncHandler(async (req, res) => {
    await adminService.deleteWarehouse(Number(req.params.id), req.user!.id);
    res.status(204).send();
  }),
);

adminRouter.get(
  '/inventory/overview',
  opsStaff,
  asyncHandler(async (_req, res) => {
    const result = await adminService.listInventoryOverview();
    res.json(result);
  }),
);

adminRouter.get(
  '/inventory',
  opsStaff,
  asyncHandler(async (req, res) => {
    const result = await adminService.listInventory({
      warehouseId: req.query.warehouseId ? Number(req.query.warehouseId) : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
    });
    res.json(result);
  }),
);

adminRouter.patch(
  '/inventory/:warehouseId/:partId',
  opsStaff,
  validate(updateInventorySchema),
  asyncHandler(async (req, res) => {
    const row = await adminService.updateInventory(
      Number(req.params.warehouseId),
      Number(req.params.partId),
      req.body.quantity,
      req.user!.id,
    );
    res.json(row);
  }),
);

adminRouter.get(
  '/shipping-zones',
  opsStaff,
  asyncHandler(async (_req, res) => {
    const zones = await adminService.listShippingZones();
    res.json(zones);
  }),
);

adminRouter.post(
  '/shipping-zones',
  adminOnly,
  validate(createShippingZoneSchema),
  asyncHandler(async (req, res) => {
    const zone = await adminService.createShippingZone(req.body, req.user!.id);
    res.status(201).json(zone);
  }),
);

adminRouter.patch(
  '/shipping-zones/:id',
  adminOnly,
  validate(updateShippingZoneSchema),
  asyncHandler(async (req, res) => {
    const zone = await adminService.updateShippingZone(
      Number(req.params.id),
      req.body,
      req.user!.id,
    );
    res.json(zone);
  }),
);

adminRouter.delete(
  '/shipping-zones/:id',
  adminOnly,
  asyncHandler(async (req, res) => {
    await adminService.deleteShippingZone(Number(req.params.id), req.user!.id);
    res.status(204).send();
  }),
);

adminRouter.get(
  '/discount-tiers',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const tiers = await adminService.listDiscountTiers();
    res.json(tiers);
  }),
);

adminRouter.post(
  '/discount-tiers',
  adminOnly,
  validate(createDiscountTierSchema),
  asyncHandler(async (req, res) => {
    const tier = await adminService.createDiscountTier(req.body, req.user!.id);
    res.status(201).json(tier);
  }),
);

adminRouter.patch(
  '/discount-tiers/:id',
  adminOnly,
  validate(updateDiscountTierSchema),
  asyncHandler(async (req, res) => {
    const tier = await adminService.updateDiscountTier(
      Number(req.params.id),
      req.body,
      req.user!.id,
    );
    res.json(tier);
  }),
);

adminRouter.get(
  '/discount-config',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const config = await discountService.getVolumeBonusConfigApi();
    res.json(config);
  }),
);

adminRouter.patch(
  '/discount-config',
  adminOnly,
  validate(updateVolumeBonusSchema),
  asyncHandler(async (req, res) => {
    const config = await discountService.updateVolumeBonusConfig(req.body, req.user!.id);
    res.json(config);
  }),
);

adminRouter.get(
  '/api-keys',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const keys = await adminService.listApiKeys();
    res.json(keys);
  }),
);

adminRouter.post(
  '/api-keys',
  adminOnly,
  validate(createApiKeySchema),
  asyncHandler(async (req, res) => {
    const key = await adminService.createApiKey(req.user!.id, req.body.label, req.body.scopes);
    res.status(201).json(key);
  }),
);

adminRouter.delete(
  '/api-keys/:id',
  adminOnly,
  asyncHandler(async (req, res) => {
    await adminService.deleteApiKey(Number(req.params.id), req.user!.id);
    res.status(204).send();
  }),
);

adminRouter.get(
  '/system/redis',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const { checkRedisHealth } = await import('../../lib/redis.js');
    const result = await checkRedisHealth();
    res.json(result);
  }),
);

adminRouter.get(
  '/system/smtp',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const { checkSmtpHealth } = await import('../../lib/mailer.js');
    const result = await checkSmtpHealth();
    res.json(result);
  }),
);
