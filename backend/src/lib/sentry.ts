import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    return;
  }
  logger.info('Sentry DSN configured (instrumentation hook reserved for future SDK wiring)');
  void env;
}

export function captureException(err: unknown): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    return;
  }
  logger.error({ err }, 'Captured exception (Sentry hook)');
}
