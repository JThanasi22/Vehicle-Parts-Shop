import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { connectDb } from '../db/client.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { QUEUE_NAME, processSendInvoiceEmail } from './sendInvoiceEmail.js';
import { run as recomputeTiers } from './recomputeTiers.js';

async function main(): Promise<void> {
  await connectDb();

  const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      switch (job.name) {
        case 'sendInvoiceEmail':
          await processSendInvoiceEmail(job.data.orderId as number);
          break;
        case 'recomputeTiers':
          await recomputeTiers();
          break;
        default:
          throw new Error(`Unknown job: ${job.name}`);
      }
    },
    { connection },
  );

  worker.on('failed', (job, err) => {
    logger.error({ err, jobId: job?.id, jobName: job?.name }, 'Job failed');
  });

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id, jobName: job.name }, 'Job completed');
  });

  logger.info({ queue: QUEUE_NAME }, 'BullMQ worker started');
}

main().catch((err) => {
  logger.error({ err }, 'Worker failed to start');
  process.exit(1);
});
