import { Router } from 'express';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../../middleware/requireAuth.js';
import * as adminService from './service.js';
import {
  updateOrderStatusSchema,
  updateUserSchema,
  createPartSchema,
  updatePartSchema,
  updateInventorySchema,
  createShippingZoneSchema,
  updateShippingZoneSchema,
  updateDiscountTierSchema,
  createApiKeySchema,
} from './schemas.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get(
  '/stats/overview',
  asyncHandler(async (_req, res) => {
    const stats = await adminService.getStatsOverview();
    res.json(stats);
  }),
);

adminRouter.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const result = await adminService.listAdminOrders({
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      status: req.query.status as string | undefined,
    });
    res.json(result);
  }),
);

adminRouter.patch(
  '/orders/:id/status',
  validate(updateOrderStatusSchema),
  asyncHandler(async (req, res) => {
    const order = await adminService.patchOrderStatus(Number(req.params.id), req.body.status);
    res.json(order);
  }),
);

adminRouter.get(
  '/users',
  asyncHandler(async (req, res) => {
    const result = await adminService.listUsers({
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
    });
    res.json(result);
  }),
);

adminRouter.patch(
  '/users/:id',
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const user = await adminService.patchUser(Number(req.params.id), req.body);
    res.json(user);
  }),
);

adminRouter.get(
  '/parts',
  asyncHandler(async (req, res) => {
    const result = await adminService.listAdminParts({
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      q: req.query.q as string | undefined,
    });
    res.json(result);
  }),
);

adminRouter.post(
  '/parts',
  validate(createPartSchema),
  asyncHandler(async (req, res) => {
    const part = await adminService.createPart(req.body);
    res.status(201).json(part);
  }),
);

adminRouter.patch(
  '/parts/:id',
  validate(updatePartSchema),
  asyncHandler(async (req, res) => {
    const part = await adminService.updatePart(Number(req.params.id), req.body);
    res.json(part);
  }),
);

adminRouter.delete(
  '/parts/:id',
  asyncHandler(async (req, res) => {
    await adminService.deletePart(Number(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.get(
  '/inventory',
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
  validate(updateInventorySchema),
  asyncHandler(async (req, res) => {
    const row = await adminService.updateInventory(
      Number(req.params.warehouseId),
      Number(req.params.partId),
      req.body.quantity,
    );
    res.json(row);
  }),
);

adminRouter.get(
  '/shipping-zones',
  asyncHandler(async (_req, res) => {
    const zones = await adminService.listShippingZones();
    res.json(zones);
  }),
);

adminRouter.post(
  '/shipping-zones',
  validate(createShippingZoneSchema),
  asyncHandler(async (req, res) => {
    const zone = await adminService.createShippingZone(req.body);
    res.status(201).json(zone);
  }),
);

adminRouter.patch(
  '/shipping-zones/:id',
  validate(updateShippingZoneSchema),
  asyncHandler(async (req, res) => {
    const zone = await adminService.updateShippingZone(Number(req.params.id), req.body);
    res.json(zone);
  }),
);

adminRouter.delete(
  '/shipping-zones/:id',
  asyncHandler(async (req, res) => {
    await adminService.deleteShippingZone(Number(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.get(
  '/discount-tiers',
  asyncHandler(async (_req, res) => {
    const tiers = await adminService.listDiscountTiers();
    res.json(tiers);
  }),
);

adminRouter.patch(
  '/discount-tiers/:id',
  validate(updateDiscountTierSchema),
  asyncHandler(async (req, res) => {
    const tier = await adminService.updateDiscountTier(Number(req.params.id), req.body);
    res.json(tier);
  }),
);

adminRouter.get(
  '/api-keys',
  asyncHandler(async (_req, res) => {
    const keys = await adminService.listApiKeys();
    res.json(keys);
  }),
);

adminRouter.post(
  '/api-keys',
  validate(createApiKeySchema),
  asyncHandler(async (req, res) => {
    const key = await adminService.createApiKey(req.user!.id, req.body.label, req.body.scopes);
    res.status(201).json(key);
  }),
);

adminRouter.delete(
  '/api-keys/:id',
  asyncHandler(async (req, res) => {
    await adminService.deleteApiKey(Number(req.params.id));
    res.status(204).send();
  }),
);
