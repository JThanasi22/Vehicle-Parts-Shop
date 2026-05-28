import { Router } from 'express';
import { z } from 'zod';
import { validate, asyncHandler } from '../../middleware/errorHandler.js';
import { apiKeyAuth } from '../../middleware/apiKeyAuth.js';
import { rateLimiter } from '../../middleware/rateLimiter.js';
import * as b2bService from './service.js';

export const b2bRouter = Router();

b2bRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const shippingQuoteBodySchema = z.object({
  destination: z.object({
    city: z.string(),
    postal_code: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  }),
  items: z.array(
    z.object({
      sku: z.string(),
      qty: z.number().int().positive(),
    }),
  ).min(1),
});

b2bRouter.get(
  '/parts',
  apiKeyAuth(['parts.read']),
  rateLimiter,
  asyncHandler(async (req, res) => {
    const result = await b2bService.listPublicParts({
      categorySlug: req.query.categorySlug as string | undefined,
      q: req.query.q as string | undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
    });
    res.json(result);
  }),
);

b2bRouter.get(
  '/parts/:sku/price',
  apiKeyAuth(['parts.read']),
  rateLimiter,
  asyncHandler(async (req, res) => {
    const qty = req.query.qty ? Number(req.query.qty) : 1;
    const result = await b2bService.getPartPrice(req.params.sku, qty);
    res.json(result);
  }),
);

b2bRouter.post(
  '/shipping/quote',
  apiKeyAuth(['shipping.read']),
  rateLimiter,
  validate(shippingQuoteBodySchema),
  asyncHandler(async (req, res) => {
    const result = await b2bService.publicShippingQuote(req.body);
    res.json(result);
  }),
);
