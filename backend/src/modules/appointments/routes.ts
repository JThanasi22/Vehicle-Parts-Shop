import { Router } from 'express';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import * as appointmentService from './service.js';
import { createAppointmentSchema } from './schemas.js';

export const appointmentsRouter = Router();

appointmentsRouter.use(requireAuth);

appointmentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await appointmentService.listAppointments(req.user!.id);
    res.json(items);
  }),
);

appointmentsRouter.post(
  '/',
  validate(createAppointmentSchema),
  asyncHandler(async (req, res) => {
    const item = await appointmentService.createAppointment(req.user!.id, req.body);
    res.status(201).json(item);
  }),
);

appointmentsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const item = await appointmentService.cancelAppointment(req.user!.id, Number(req.params.id));
    res.json(item);
  }),
);
