import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { getStripe } from '../../lib/stripe.js';
import { AppError } from '../../types/index.js';
import { getOrderForPayment, markOrderPaid } from '../orders/service.js';
import { enqueueSendInvoiceEmail } from '../../jobs/sendInvoiceEmail.js';

export async function createPaymentIntent(userId: number, orderId: number) {
  const order = await getOrderForPayment(userId, orderId);
  const db = getDb();

  const existing = await db.collection(COLLECTIONS.payments).findOne({
    order_id: orderId,
    status: { $in: ['PENDING', 'SUCCEEDED'] },
  });
  if (existing?.status === 'SUCCEEDED') {
    throw new AppError(400, 'ALREADY_PAID', 'Order is already paid');
  }
  if (existing?.provider === 'cash_on_pickup') {
    throw new AppError(400, 'CASH_ON_PICKUP', 'Order is set for cash payment on pickup');
  }

  const stripe = getStripe();
  const amountCents = order.total_cents as number;

  if (existing?.status === 'PENDING' && existing.provider === 'stripe') {
    const intent = await stripe.paymentIntents.retrieve(existing.provider_ref as string);
    return { clientSecret: intent.client_secret, paymentId: existing.id as number };
  }

  const intent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: 'eur',
    metadata: {
      orderId: String(orderId),
      reference: order.reference as string,
    },
  });

  const paymentId = await nextId('payments');
  await db.collection(COLLECTIONS.payments).insertOne({
    id: paymentId,
    order_id: orderId,
    provider: 'stripe',
    provider_ref: intent.id,
    amount_cents: amountCents,
    currency: 'EUR',
    status: 'PENDING',
    created_at: new Date(),
  });

  return { clientSecret: intent.client_secret, paymentId };
}

export async function confirmCashOnPickup(userId: number, orderId: number) {
  const order = await getOrderForPayment(userId, orderId);
  const db = getDb();

  const existing = await db.collection(COLLECTIONS.payments).findOne({
    order_id: orderId,
    status: { $in: ['PENDING', 'SUCCEEDED'] },
  });
  if (existing?.status === 'SUCCEEDED') {
    throw new AppError(400, 'ALREADY_PAID', 'Order is already paid');
  }
  if (existing) {
    throw new AppError(400, 'PAYMENT_IN_PROGRESS', 'Payment already initiated for this order');
  }

  const paymentId = await nextId('payments');
  await db.collection(COLLECTIONS.payments).insertOne({
    id: paymentId,
    order_id: orderId,
    provider: 'cash_on_pickup',
    provider_ref: `cash-${orderId}-${paymentId}`,
    amount_cents: order.total_cents as number,
    currency: 'EUR',
    status: 'PENDING',
    created_at: new Date(),
  });

  return { paymentId, method: 'cash_on_pickup' as const };
}

export async function handlePaymentSucceeded(paymentIntentId: string): Promise<void> {
  const db = getDb();
  const payment = await db.collection(COLLECTIONS.payments).findOne({
    provider_ref: paymentIntentId,
  });
  if (!payment || payment.status === 'SUCCEEDED') {
    return;
  }

  const orderId = payment.order_id as number;

  await db.collection(COLLECTIONS.payments).updateOne(
    { id: payment.id },
    { $set: { status: 'SUCCEEDED' } },
  );
  await markOrderPaid(orderId);

  try {
    await enqueueSendInvoiceEmail(orderId);
  } catch (err) {
    const { logger } = await import('../../config/logger.js');
    logger.error({ err, orderId }, 'Failed to enqueue invoice email job');
  }
}

export async function handlePaymentFailed(paymentIntentId: string): Promise<void> {
  const db = getDb();
  await db.collection(COLLECTIONS.payments).updateOne(
    { provider_ref: paymentIntentId },
    { $set: { status: 'FAILED' } },
  );
}
