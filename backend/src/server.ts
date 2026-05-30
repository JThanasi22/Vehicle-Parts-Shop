import { createApp } from './app.js';
import { connectDb } from './db/client.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { initSentry } from './lib/sentry.js';
import { getS3CredentialWarnings, isS3Configured } from './lib/objectStorage.js';

async function main(): Promise<void> {
  initSentry();
  await connectDb();

  if (!isS3Configured()) {
    logger.error('S3 is not configured — invoice PDF uploads will fail');
  } else {
    const warnings = getS3CredentialWarnings();
    for (const message of warnings) {
      logger.warn({ message }, 'S3 credential check');
    }
  }
  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'Server listening');
  });
}

main().catch((err) => {
  logger.error({ err }, 'Failed to start server');
  process.exit(1);
});
