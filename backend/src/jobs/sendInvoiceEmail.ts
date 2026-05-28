import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { generateAndStoreInvoice } from '../modules/invoices/service.js';

export const QUEUE_NAME = 'autoservice-jobs';

function createConnection(): Redis {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
}

let invoiceQueue: Queue | null = null;

function getInvoiceQueue(): Queue {
  if (!invoiceQueue) {
    invoiceQueue = new Queue(QUEUE_NAME, { connection: createConnection() });
  }
  return invoiceQueue;
}

export async function enqueueSendInvoiceEmail(orderId: number): Promise<void> {
  await getInvoiceQueue().add(
    'sendInvoiceEmail',
    { orderId },
    { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
  );
}

export async function processSendInvoiceEmail(orderId: number): Promise<void> {
  await generateAndStoreInvoice(orderId);
}
