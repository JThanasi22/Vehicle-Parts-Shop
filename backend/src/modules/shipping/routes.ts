import { Router } from 'express';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as shippingService from './service.js';
import { shippingQuoteSchema } from './schemas.js';

export const shippingRouter = Router();

shippingRouter.post(
  '/quote',
  requireAuth,
  validate(shippingQuoteSchema),
  asyncHandler(async (req, res) => {
    const { addressId, warehouseId, items } = req.body;
    const quote = await shippingService.quoteForUser(req.user!.id, addressId, warehouseId, items);
    res.json(quote);
  }),
);
