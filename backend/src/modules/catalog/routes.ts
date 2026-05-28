import { Router } from 'express';
import { asyncHandler } from '../../middleware/errorHandler.js';
import * as catalogService from './service.js';

export const catalogRouter = Router();

catalogRouter.get(
  '/parts',
  asyncHandler(async (req, res) => {
    const result = await catalogService.listParts({
      q: req.query.q as string | undefined,
      categoryId: req.query.categoryId ? Number(req.query.categoryId) : undefined,
      make: req.query.make as string | undefined,
      model: req.query.model as string | undefined,
      year: req.query.year ? Number(req.query.year) : undefined,
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
    });
    res.json(result);
  }),
);

catalogRouter.get(
  '/parts/:id',
  asyncHandler(async (req, res) => {
    const part = await catalogService.getPartById(Number(req.params.id));
    res.json(part);
  }),
);

catalogRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await catalogService.listCategories();
    res.json(categories);
  }),
);
