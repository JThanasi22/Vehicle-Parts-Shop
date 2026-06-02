import { Queue } from 'bullmq';
import { createRedisClient } from '../lib/redis.js';
import {
  generateAndStoreInvoice,
  sendInvoiceEmailForOrder,
} from '../modules/invoices/service.js';

export const QUEUE_NAME = 'autoservice-jobs';

let invoiceQueue: Queue | null = null;

function getInvoiceQueue(): Queue {
  if (!invoiceQueue) {
    invoiceQueue = new Queue(QUEUE_NAME, { connection: createRedisClient() });
  }
  return invoiceQueue;
}

export async function enqueueSendInvoiceEmail(orderId: number): Promise<void> {
  await getInvoiceQueue().add(
    'sendInvoiceEmail',
    { orderId },
    {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      jobId: `send-invoice-email-${orderId}`,
    },
  );
}

export async function ensureRecomputeTiersSchedule(): Promise<void> {
  const queue = getInvoiceQueue();
  const repeatable = await queue.getRepeatableJobs();
  const exists = repeatable.some((j) => j.name === 'recomputeTiers');
  if (!exists) {
    await queue.add(
      'recomputeTiers',
      {},
      { repeat: { pattern: '0 2 * * *' }, jobId: 'nightly-recompute-tiers' },
    );
  }
}

export async function processSendInvoiceEmail(orderId: number): Promise<void> {
  await generateAndStoreInvoice(orderId);
  await sendInvoiceEmailForOrder(orderId);
}
