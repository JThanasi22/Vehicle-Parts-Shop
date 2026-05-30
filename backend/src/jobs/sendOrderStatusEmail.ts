import { Queue } from 'bullmq';
import { COLLECTIONS, getDb } from '../db/client.js';
import { env } from '../config/env.js';
import { buildBrandedEmail } from '../lib/emailTemplate.js';
import { sendMail } from '../lib/mailer.js';
import { createRedisClient } from '../lib/redis.js';
import type { OrderStatus } from '../types/index.js';
import { QUEUE_NAME } from './sendInvoiceEmail.js';

type StatusEmailContent = {
  subject: string;
  title: string;
  paragraphs: string[];
};

const STATUS_EMAIL_COPY: Partial<Record<OrderStatus, StatusEmailContent>> = {
  PREPARING: {
    subject: 'Porosia juaj është në përgatitje — AutoService',
    title: 'Porosia është në përgatitje',
    paragraphs: [
      'Porosia juaj po përgatitet në magazinën tonë.',
      'Do t’ju njoftojmë kur të dërgohet.',
    ],
  },
  SHIPPED: {
    subject: 'Porosia juaj u dërgua — AutoService',
    title: 'Porosia u dërgua',
    paragraphs: [
      'Porosia juaj është nisur drejt adresës suaj të dorëzimit.',
      'Do t’ju njoftojmë kur të dorëzohet.',
    ],
  },
  DELIVERED: {
    subject: 'Porosia juaj u dorëzua — AutoService',
    title: 'Porosia u dorëzua',
    paragraphs: [
      'Porosia juaj u dorëzua me sukses.',
      'Faleminderit që zgjodhët AutoService!',
    ],
  },
  CANCELLED: {
    subject: 'Porosia juaj u anulua — AutoService',
    title: 'Porosia u anulua',
    paragraphs: [
      'Porosia juaj u anulua.',
      'Nëse keni pyetje, na kontaktoni.',
    ],
  },
};

let queue: Queue | null = null;

function getQueue(): Queue {
  if (!queue) {
    queue = new Queue(QUEUE_NAME, { connection: createRedisClient() });
  }
  return queue;
}

export async function enqueueSendOrderStatusEmail(
  orderId: number,
  previousStatus: OrderStatus,
  newStatus: OrderStatus,
): Promise<void> {
  await getQueue().add(
    'sendOrderStatusEmail',
    { orderId, previousStatus, newStatus },
    { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
  );
}

export async function processSendOrderStatusEmail(
  orderId: number,
  newStatus: OrderStatus,
): Promise<void> {
  const copy = STATUS_EMAIL_COPY[newStatus];
  if (!copy) return;

  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order) return;

  const user = await db.collection(COLLECTIONS.users).findOne({ id: order.user_id });
  if (!user?.email) return;

  const reference = order.reference as string;
  const orderUrl = `${env.APP_PUBLIC_URL}/orders/${orderId}`;
  const { html, text } = buildBrandedEmail({
    subject: copy.subject,
    previewText: `${copy.title} — ${reference}`,
    title: copy.title,
    paragraphs: [`Referenca: ${reference}`, ...copy.paragraphs],
    cta: { label: 'Shiko porosinë', href: orderUrl },
  });

  await sendMail({
    to: user.email as string,
    subject: copy.subject,
    text,
    html,
  });
}
