import { Router } from 'express';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as orderService from './service.js';
import * as paymentService from '../payments/service.js';
import { createOrderSchema } from './schemas.js';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await orderService.listOrders(req.user!.id, {
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      status: req.query.status as string | undefined,
      q: req.query.q as string | undefined,
    });
    res.json(result);
  }),
);

ordersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await orderService.getOrder(req.user!.id, Number(req.params.id));
    res.json(order);
  }),
);

ordersRouter.post(
  '/',
  validate(createOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await orderService.createOrder(req.user!.id, req.body);
    res.status(201).json(order);
  }),
);

ordersRouter.post(
  '/:id/pay',
  asyncHandler(async (req, res) => {
    const result = await paymentService.createPaymentIntent(
      req.user!.id,
      Number(req.params.id),
    );
    res.json(result);
  }),
);

ordersRouter.post(
  '/:id/confirm-pay',
  asyncHandler(async (req, res) => {
    const result = await paymentService.confirmStripePayment(
      req.user!.id,
      Number(req.params.id),
    );
    res.json(result);
  }),
);

ordersRouter.post(
  '/:id/pay-cash',
  asyncHandler(async (req, res) => {
    const result = await paymentService.confirmCashOnPickup(
      req.user!.id,
      Number(req.params.id),
    );
    res.json(result);
  }),
);

ordersRouter.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = await orderService.cancelOrder(req.user!.id, Number(req.params.id));
    res.json(order);
  }),
);
