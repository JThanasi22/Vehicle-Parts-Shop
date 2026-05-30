import { Worker } from 'bullmq';
import { connectDb } from '../db/client.js';
import { logger } from '../config/logger.js';
import { createRedisClient, isRedisEnabled } from '../lib/redis.js';
import { QUEUE_NAME, ensureRecomputeTiersSchedule, processSendInvoiceEmail } from './sendInvoiceEmail.js';
import { processSendOrderStatusEmail } from './sendOrderStatusEmail.js';
import { processSendAppointmentReportEmail } from './sendAppointmentReportEmail.js';
import { run as recomputeTiers } from './recomputeTiers.js';

async function main(): Promise<void> {
  await connectDb();

  if (!isRedisEnabled()) {
    throw new Error('REDIS_URL is required to run the worker');
  }

  const connection = createRedisClient();

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      switch (job.name) {
        case 'sendInvoiceEmail':
          await processSendInvoiceEmail(job.data.orderId as number);
          break;
        case 'sendOrderStatusEmail': {
          const { orderId, newStatus } = job.data as { orderId: number; newStatus: string };
          await processSendOrderStatusEmail(orderId, newStatus as import('../types/index.js').OrderStatus);
          break;
        }
        case 'sendAppointmentReportEmail':
          await processSendAppointmentReportEmail(job.data.appointmentId as number);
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

  await ensureRecomputeTiersSchedule();
  logger.info({ queue: QUEUE_NAME }, 'BullMQ worker started');
}

main().catch((err) => {
  logger.error({ err }, 'Worker failed to start');
  process.exit(1);
});
