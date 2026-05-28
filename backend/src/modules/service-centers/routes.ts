import { Router } from 'express';
import { asyncHandler } from '../../middleware/errorHandler.js';
import * as appointmentService from '../appointments/service.js';

export const serviceCentersRouter = Router();

serviceCentersRouter.get(
  '/service-centers',
  asyncHandler(async (_req, res) => {
    const items = await appointmentService.listServiceCenters();
    res.json(items);
  }),
);

serviceCentersRouter.get(
  '/service-types',
  asyncHandler(async (_req, res) => {
    const items = await appointmentService.listServiceTypes();
    res.json(items);
  }),
);

serviceCentersRouter.get(
  '/service-centers/:id/available-slots',
  asyncHandler(async (req, res) => {
    const date = req.query.date as string;
    const serviceTypeId = Number(req.query.serviceTypeId);
    if (!date || !serviceTypeId) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'date and serviceTypeId are required',
        details: [],
      });
      return;
    }
    const slots = await appointmentService.getAvailableSlots(
      Number(req.params.id),
      date,
      serviceTypeId,
    );
    res.json({ slots });
  }),
);
