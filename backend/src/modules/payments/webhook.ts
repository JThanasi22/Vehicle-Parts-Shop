import express, { Router } from 'express';
import { env } from '../../config/env.js';
import { getStripe } from '../../lib/stripe.js';
import { logger } from '../../config/logger.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { handlePaymentFailed, handlePaymentSucceeded } from './service.js';

export const paymentsWebhookRouter = Router();

paymentsWebhookRouter.post(
  '/',
  express.raw({ type: 'application/json' }),
  asyncHandler(async (req, res) => {
    const stripe = getStripe();
    const sig = req.headers['stripe-signature'];
    if (!sig || typeof sig !== 'string') {
      res.status(400).json({ error: 'MISSING_SIGNATURE', message: 'Missing Stripe signature', details: [] });
      return;
    }

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body as Buffer, sig, env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      logger.error({ err }, 'Stripe webhook signature verification failed');
      res.status(400).json({ error: 'INVALID_SIGNATURE', message: 'Invalid signature', details: [] });
      return;
    }

    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentSucceeded(event.data.object.id);
        break;
      case 'payment_intent.payment_failed':
        await handlePaymentFailed(event.data.object.id);
        break;
      default:
        break;
    }

    res.json({ received: true });
  }),
);
