import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { loadOpenApiSpec } from './lib/swagger.js';
import { corsOrigins } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/routes.js';
import { addressesRouter } from './modules/addresses/routes.js';
import { vehiclesRouter } from './modules/vehicles/routes.js';
import { catalogRouter } from './modules/catalog/routes.js';
import { shippingRouter } from './modules/shipping/routes.js';
import { ordersRouter } from './modules/orders/routes.js';
import { appointmentsRouter } from './modules/appointments/routes.js';
import { serviceCentersRouter } from './modules/service-centers/routes.js';
import { adminRouter } from './modules/admin/routes.js';
import { paymentsWebhookRouter } from './modules/payments/webhook.js';
import { b2bRouter } from './modules/b2b-api/routes.js';
export function createApp(): express.Application {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: corsOrigins(), credentials: true }));
  app.use(pinoHttp({ logger }));

  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/webhook/stripe', paymentsWebhookRouter);

  app.use(express.json());

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/addresses', addressesRouter);
  app.use('/api/v1/vehicles', vehiclesRouter);
  app.use('/api/v1', catalogRouter);
  app.use('/api/v1/shipping', shippingRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use('/api/v1/appointments', appointmentsRouter);
  app.use('/api/v1', serviceCentersRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/public/v1', b2bRouter);

  const openApiSpec = loadOpenApiSpec();
  app.use('/public/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use(errorHandler);

  return app;
}
