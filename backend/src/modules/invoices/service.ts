import PDFDocument from 'pdfkit';
import { COLLECTIONS, getDb } from '../../db/client.js';
import { nextId, nextReference } from '../../lib/reference.js';
import { toApiMoney } from '../../lib/money.js';
import { uploadBuffer } from '../../lib/s3.js';
import { sendMail } from '../../lib/mailer.js';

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
  const items = await db.collection(COLLECTIONS.order_items).find({ order_id: orderId }).toArray();
  const parts = await db
    .collection(COLLECTIONS.parts)
    .find({ id: { $in: items.map((i) => i.part_id) } })
    .toArray();
  const partMap = new Map(parts.map((p) => [p.id as number, p]));

  const invoiceNumber = await nextReference('INV');
  const invoiceId = await nextId('invoices');
  const issuedAt = new Date();

  const chunks: Buffer[] = [];
  const doc = new PDFDocument({ margin: 50 });
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const pdfDone = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });

  doc.fontSize(20).text('AutoService Invoice', { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text(`Invoice: ${invoiceNumber}`);
  doc.text(`Order: ${order.reference}`);
  doc.text(`Date: ${issuedAt.toISOString().slice(0, 10)}`);
  doc.text(`Customer: ${user?.email ?? 'N/A'}`);
  doc.moveDown();

  doc.text('Items:');
  for (const item of items) {
    const part = partMap.get(item.part_id as number);
    doc.text(
      `- ${part?.name ?? item.part_id} x${item.quantity}: EUR ${toApiMoney(item.line_total_cents as number).toFixed(2)}`,
    );
  }

  doc.moveDown();
  doc.text(`Subtotal: EUR ${toApiMoney(order.subtotal_cents as number).toFixed(2)}`);
  doc.text(`Discount: EUR ${toApiMoney(order.discount_amount_cents as number).toFixed(2)}`);
  doc.text(`Shipping: EUR ${toApiMoney(order.shipping_cost_cents as number).toFixed(2)}`);
  doc.text(`Total: EUR ${toApiMoney(order.total_cents as number).toFixed(2)}`);
  doc.end();

  const pdfBuffer = await pdfDone;
  const year = issuedAt.getUTCFullYear();
  const key = `invoices/${year}/${invoiceNumber}.pdf`;
  const pdfUrl = await uploadBuffer(key, pdfBuffer, 'application/pdf');

  const invoiceDoc = {
    id: invoiceId,
    order_id: orderId,
    number: invoiceNumber,
    issued_at: issuedAt,
    pdf_url: pdfUrl,
    total_cents: order.total_cents,
  };

  await db.collection(COLLECTIONS.invoices).insertOne(invoiceDoc);

  if (user?.email) {
    await sendMail({
      to: user.email as string,
      subject: `Invoice ${invoiceNumber} — AutoService`,
      text: `Your invoice for order ${order.reference} is ready: ${pdfUrl}`,
      html: `<p>Your invoice for order <strong>${order.reference}</strong> is ready.</p><p><a href="${pdfUrl}">Download PDF</a></p>`,
    });
  }

  return invoiceDoc;
}
