import { Router } from 'express';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as vehicleService from './service.js';
import { createVehicleSchema, updateVehicleSchema } from './schemas.js';

export const vehiclesRouter = Router();

vehiclesRouter.use(requireAuth);

vehiclesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await vehicleService.listVehicles(req.user!.id);
    res.json(items);
  }),
);

vehiclesRouter.post(
  '/',
  validate(createVehicleSchema),
  asyncHandler(async (req, res) => {
    const item = await vehicleService.createVehicle(req.user!.id, req.body);
    res.status(201).json(item);
  }),
);

vehiclesRouter.patch(
  '/:id',
  validate(updateVehicleSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const item = await vehicleService.updateVehicle(req.user!.id, id, req.body);
    res.json(item);
  }),
);

vehiclesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await vehicleService.deleteVehicle(req.user!.id, id);
    res.status(204).send();
  }),
);
