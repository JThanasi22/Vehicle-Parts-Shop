import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId } from '../../lib/reference.js';
import { getStripe } from '../../lib/stripe.js';
import { AppError } from '../../types/index.js';
import { getOrderForPayment, markOrderPaid } from '../orders/service.js';
import { ensureInvoiceForPaidOrder } from '../invoices/service.js';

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

async function completeStripePaymentIfSucceeded(providerRef: string): Promise<boolean> {
  const stripe = getStripe();
  const intent = await stripe.paymentIntents.retrieve(providerRef);
  if (intent.status === 'succeeded') {
    await handlePaymentSucceeded(intent.id);
    return true;
  }
  return false;
}

export async function confirmStripePayment(userId: number, orderId: number) {
  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({
    id: orderId,
    user_id: userId,
  });
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  const payment = await db.collection(COLLECTIONS.payments).findOne({
    order_id: orderId,
    provider: 'stripe',
    status: { $in: ['PENDING', 'SUCCEEDED'] },
  });
  if (!payment) {
    throw new AppError(400, 'NO_STRIPE_PAYMENT', 'No card payment found for this order');
  }

  if (order.status === 'PAID') {
    await ensureInvoiceForPaidOrder(orderId);
    return { status: 'paid' as const, paymentId: payment.id as number };
  }

  if (order.status !== 'CREATED') {
    throw new AppError(400, 'INVALID_STATUS', 'Order is not payable');
  }

  if (payment.status === 'SUCCEEDED') {
    await markOrderPaid(orderId);
    await ensureInvoiceForPaidOrder(orderId);
    return { status: 'paid' as const, paymentId: payment.id as number };
  }

  const completed = await completeStripePaymentIfSucceeded(payment.provider_ref as string);
  if (completed) {
    return { status: 'paid' as const, paymentId: payment.id as number };
  }

  const stripe = getStripe();
  const intent = await stripe.paymentIntents.retrieve(payment.provider_ref as string);
  if (intent.status === 'processing') {
    throw new AppError(400, 'PAYMENT_PROCESSING', 'Card payment is still processing');
  }

  throw new AppError(400, 'PAYMENT_NOT_COMPLETE', 'Card payment was not completed');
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
  if (existing?.provider === 'stripe' && existing.status === 'PENDING') {
    const paid = await completeStripePaymentIfSucceeded(existing.provider_ref as string);
    if (paid) {
      throw new AppError(400, 'ALREADY_PAID', 'Order is already paid');
    }
    throw new AppError(
      400,
      'CARD_PAYMENT_IN_PROGRESS',
      'A card payment was already started for this order. Complete or cancel it before choosing cash.',
    );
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
  if (!payment) {
    return;
  }

  const orderId = payment.order_id as number;

  if (payment.status !== 'SUCCEEDED') {
    await db.collection(COLLECTIONS.payments).updateOne(
      { id: payment.id },
      { $set: { status: 'SUCCEEDED' } },
    );
  }

  await markOrderPaid(orderId);

  try {
    await ensureInvoiceForPaidOrder(orderId);
  } catch (err) {
    const { logger } = await import('../../config/logger.js');
    logger.error({ err, orderId }, 'Failed to create invoice after card payment');
  }
}

export async function handlePaymentFailed(paymentIntentId: string): Promise<void> {
  const db = getDb();
  await db.collection(COLLECTIONS.payments).updateOne(
    { provider_ref: paymentIntentId },
    { $set: { status: 'FAILED' } },
  );
}
