import { createApp } from './app.js';
import { connectDb } from './db/client.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { getRedis } from './lib/redis.js';

async function main(): Promise<void> {
  await connectDb();
  getRedis();
  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'Server listening');
  });
}

main().catch((err) => {
  logger.error({ err }, 'Failed to start server');
  process.exit(1);
});
