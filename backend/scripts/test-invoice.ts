import { connectDb, disconnectDb } from '../src/db/client.js';
import { generateAndStoreInvoice } from '../src/modules/invoices/service.js';

const orderId = Number(process.argv[2]);
if (!orderId) {
  console.error('Usage: npm run job:test-invoice -- <orderId>');
  process.exit(1);
}

await connectDb();
try {
  const invoice = await generateAndStoreInvoice(orderId);
  console.log('Invoice created:', invoice.number ?? invoice);
  console.log('PDF URL:', invoice.pdf_url);
} catch (err) {
  console.error('Failed:', err);
  process.exit(1);
} finally {
  await disconnectDb();
}
