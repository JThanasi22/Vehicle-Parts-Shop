import { Router } from 'express';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as addressService from './service.js';
import { createAddressSchema, updateAddressSchema } from './schemas.js';

export const addressesRouter = Router();

addressesRouter.use(requireAuth);

addressesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await addressService.listAddresses(req.user!.id);
    res.json(items);
  }),
);

addressesRouter.post(
  '/',
  validate(createAddressSchema),
  asyncHandler(async (req, res) => {
    const item = await addressService.createAddress(req.user!.id, req.body);
    res.status(201).json(item);
  }),
);

addressesRouter.patch(
  '/:id',
  validate(updateAddressSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const item = await addressService.updateAddress(req.user!.id, id, req.body);
    res.json(item);
  }),
);

addressesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await addressService.deleteAddress(req.user!.id, id);
    res.status(204).send();
  }),
);
