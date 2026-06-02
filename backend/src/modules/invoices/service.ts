import { MongoServerError } from 'mongodb';
import { COLLECTIONS, getDb } from '../../db/client.js';
import { logger } from '../../config/logger.js';
import { isRedisEnabled } from '../../lib/redis.js';
import { nextId, nextReference } from '../../lib/reference.js';
import { toApiMoney } from '../../lib/money.js';
import { presignedInvoiceDownloadUrl, storePdfBuffer } from '../../lib/objectStorage.js';
import { buildBrandedEmail } from '../../lib/emailTemplate.js';
import { sendMail } from '../../lib/mailer.js';
import { AppError } from '../../types/index.js';
import { buildInvoicePdf } from './invoicePdf.js';

const PAID_ORDER_STATUSES = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];

function formatAddressLines(addr: Record<string, unknown>): string[] {
  const lines: string[] = [];
  const line1 = addr.line1 as string | undefined;
  const line2 = addr.line2 as string | undefined;
  const city = addr.city as string | undefined;
  const postal = addr.postal_code as string | undefined;
  const country = addr.country_code as string | undefined;
  if (line1) lines.push(line1);
  if (line2) lines.push(line2);
  const cityLine = [postal, city].filter(Boolean).join(' ');
  if (cityLine) lines.push(cityLine);
  if (country) lines.push(country);
  return lines;
}

function customerDisplayName(
  user: Record<string, unknown> | null,
  email: string,
): string {
  const first = (user?.first_name as string | null)?.trim();
  const last = (user?.last_name as string | null)?.trim();
  const full = [first, last].filter(Boolean).join(' ');
  return full || email;
}

function isDuplicateKeyError(err: unknown): boolean {
  return err instanceof MongoServerError && err.code === 11000;
}

async function deliverInvoiceEmail(orderId: number): Promise<boolean> {
  if (isRedisEnabled()) {
    try {
      const { enqueueSendInvoiceEmail } = await import('../../jobs/sendInvoiceEmail.js');
      await enqueueSendInvoiceEmail(orderId);
      return true;
    } catch (err) {
      logger.error({ err, orderId }, 'Failed to queue invoice email');
      return false;
    }
  }
  try {
    await sendInvoiceEmailForOrder(orderId);
    return true;
  } catch (err) {
    logger.error({ err, orderId }, 'Failed to send invoice email');
    return false;
  }
}

export async function sendInvoiceEmailForOrder(orderId: number): Promise<void> {
  const db = getDb();
  const invoice = await db.collection(COLLECTIONS.invoices).findOne({ order_id: orderId });
  if (!invoice) {
    throw new Error(`Invoice for order ${orderId} not found`);
  }

  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  const user = await db.collection(COLLECTIONS.users).findOne({ id: order.user_id });
  if (!user?.email) {
    return;
  }

  const invoiceNumber = invoice.number as string;
  const reference = String(order.reference);
  const downloadUrl = await presignedInvoiceDownloadUrl(invoice, 'email');
  const { html, text } = buildBrandedEmail({
    subject: `Fatura ${invoiceNumber} — AutoService`,
    previewText: `Fatura juaj për porosinë ${reference} është gati`,
    title: 'Fatura juaj është gati',
    paragraphs: [
      `Fatura nr. ${invoiceNumber} për porosinë ${reference} është gjeneruar.`,
      'Mund ta shkarkoni dokumentin PDF duke klikuar butonin më poshtë.',
    ],
    cta: {
      label: 'Shkarko faturën (PDF)',
      href: downloadUrl,
    },
    footnote: 'Ruajeni këtë faturë për regjistrat tuaj.',
  });
  await sendMail({
    to: user.email as string,
    subject: `Fatura ${invoiceNumber} — AutoService`,
    text,
    html,
  });
}

export async function generateAndStoreInvoice(orderId: number): Promise<Record<string, unknown>> {
  const db = getDb();

  const existing = await db.collection(COLLECTIONS.invoices).findOne({ order_id: orderId });
  if (existing) {
    return existing;
  }

  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  const user = await db.collection(COLLECTIONS.users).findOne({ id: order.user_id });
  const profile = user
    ? await db.collection(COLLECTIONS.customer_profiles).findOne({ user_id: user.id })
    : null;

  let addressLines: string[] | undefined;
  if (order.shipping_address_id) {
    const address = await db.collection(COLLECTIONS.addresses).findOne({
      id: order.shipping_address_id,
    });
    if (address) {
      addressLines = formatAddressLines(address);
    }
  }

  const items = await db.collection(COLLECTIONS.order_items).find({ order_id: orderId }).toArray();
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find({ id: { $in: items.map((i) => i.part_id) } })
    .toArray();
  const partMap = new Map(parts.map((p) => [p.id as number, p]));

  const invoiceNumber = await nextReference('INV');
  const invoiceId = await nextId('invoices');
  const issuedAt = new Date();
  const email = (user?.email as string) ?? 'N/A';

  const pdfItems = items.map((item) => {
    const part = partMap.get(item.part_id as number);
    const qty = item.quantity as number;
    const lineTotal = toApiMoney(item.line_total_cents as number);
    return {
      name: (part?.name as string) ?? `Pjesa #${item.part_id}`,
      sku: (part?.sku as string) ?? '—',
      quantity: qty,
      unitPrice: qty > 0 ? lineTotal / qty : lineTotal,
      lineTotal,
    };
  });

  const pdfBuffer = await buildInvoicePdf({
    invoiceNumber,
    orderReference: String(order.reference),
    issuedAt,
    customer: {
      name: customerDisplayName(user, email),
      email,
      taxId: (profile?.tax_id as string | null) ?? null,
      addressLines,
    },
    items: pdfItems,
    subtotal: toApiMoney(order.subtotal_cents as number),
    discountPct: (order.discount_pct as number) ?? 0,
    discountAmount: toApiMoney(order.discount_amount_cents as number),
    shippingCost: toApiMoney(order.shipping_cost_cents as number),
    total: toApiMoney(order.total_cents as number),
  });

  const year = issuedAt.getUTCFullYear();
  const key = `invoices/${year}/${invoiceNumber}.pdf`;
  const storageKey = await storePdfBuffer(key, pdfBuffer);

  const invoiceDoc = {
    id: invoiceId,
    order_id: orderId,
    number: invoiceNumber,
    issued_at: issuedAt,
    pdf_url: storageKey,
    total_cents: order.total_cents,
  };

  try {
    await db.collection(COLLECTIONS.invoices).insertOne(invoiceDoc);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      const raced = await db.collection(COLLECTIONS.invoices).findOne({ order_id: orderId });
      if (raced) {
        return raced;
      }
    }
    throw err;
  }

  return invoiceDoc;
}

export async function regenerateInvoice(orderId: number): Promise<{
  number: string;
  pdfUrl: string;
  emailQueued: boolean;
}> {
  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  if (!PAID_ORDER_STATUSES.includes(order.status as string)) {
    throw new AppError(400, 'INVALID_STATUS', 'Invoice is only available for paid orders');
  }

  await db.collection(COLLECTIONS.invoices).deleteOne({ order_id: orderId });
  const user = await db.collection(COLLECTIONS.users).findOne({ id: order.user_id });
  const doc = await generateAndStoreInvoice(orderId);
  const emailQueued = user?.email ? await deliverInvoiceEmail(orderId) : false;

  return {
    number: doc.number as string,
    pdfUrl: await presignedInvoiceDownloadUrl(doc, 'api'),
    emailQueued,
  };
}

export async function ensureInvoiceForPaidOrder(orderId: number): Promise<void> {
  const db = getDb();
  const order = await db.collection(COLLECTIONS.orders).findOne({ id: orderId });
  if (!order || !PAID_ORDER_STATUSES.includes(order.status as string)) {
    return;
  }

  const existing = await db.collection(COLLECTIONS.invoices).findOne({ order_id: orderId });
  if (existing) {
    return;
  }

  try {
    await generateAndStoreInvoice(orderId);
    await deliverInvoiceEmail(orderId);
  } catch (err) {
    logger.error({ err, orderId }, 'Failed to generate invoice synchronously');
    if (isRedisEnabled()) {
      const { enqueueSendInvoiceEmail } = await import('../../jobs/sendInvoiceEmail.js');
      await enqueueSendInvoiceEmail(orderId);
    } else {
      throw err;
    }
  }
}
