import PDFDocument from 'pdfkit';
import { env } from '../../config/env.js';

const BRAND = '#1e3a5f';
const ACCENT = '#0d9488';
const MUTED = '#64748b';
const LINE = '#e2e8f0';
const TEXT = '#1e293b';
const PAGE_MARGIN = 48;

export type InvoicePdfItem = {
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type InvoicePdfInput = {
  invoiceNumber: string;
  orderReference: string;
  issuedAt: Date;
  customer: {
    name: string;
    email: string;
    taxId?: string | null;
    addressLines?: string[];
  };
  items: InvoicePdfItem[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  shippingCost: number;
  total: number;
};

function eur(amount: number): string {
  return `€ ${amount.toFixed(2)}`;
}

function formatInvoiceDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function buildInvoicePdf(input: InvoicePdfInput): Promise<Buffer> {
  const chunks: Buffer[] = [];
  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN });
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const pdfDone = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });

  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const left = PAGE_MARGIN;

  const headerH = 92;
  doc.rect(0, 0, pageWidth, headerH).fill(BRAND);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(24).text('FATURË', left, 30, {
    width: contentWidth,
    align: 'right',
  });
  doc.fontSize(20).text('AutoService', left, 28);
  doc.font('Helvetica').fontSize(9).fillColor('#94a3b8').text('Pjesë & shërbime automobilistike', left, 52);

  let y = headerH + 28;

  const rightColX = left + contentWidth / 2 + 12;

  doc.fillColor(BRAND).font('Helvetica-Bold').fontSize(8).text('KLIENTI', left, y);
  let clientY = y + 14;
  doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(11).text(input.customer.name, left, clientY, {
    width: contentWidth / 2 - 8,
  });
  clientY += 16;
  doc.font('Helvetica').fontSize(10).fillColor(MUTED).text(input.customer.email, left, clientY);
  clientY += 14;
  if (input.customer.taxId) {
    doc.text(`NIPT: ${input.customer.taxId}`, left, clientY);
    clientY += 14;
  }
  if (input.customer.addressLines?.length) {
    doc.fillColor(TEXT).fontSize(9);
    for (const line of input.customer.addressLines) {
      doc.text(line, left, clientY, { width: contentWidth / 2 - 8 });
      clientY += 13;
    }
  }

  let metaY = y;
  doc.fillColor(BRAND).font('Helvetica-Bold').fontSize(8).text('DETAJET E FATURËS', rightColX, metaY);
  metaY += 14;
  const metaRows: Array<[string, string]> = [
    ['Nr. faturës', input.invoiceNumber],
    ['Porosia', input.orderReference],
    ['Data', formatInvoiceDate(input.issuedAt)],
  ];
  for (const [label, value] of metaRows) {
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(label, rightColX, metaY, { width: 88 });
    doc
      .font('Helvetica-Bold')
      .fillColor(TEXT)
      .fontSize(10)
      .text(value, rightColX + 90, metaY, { width: contentWidth / 2 - 98 });
    metaY += 17;
  }

  y = Math.max(clientY, metaY) + 22;

  const col = {
    desc: { x: left, w: 200 },
    sku: { x: left + 200, w: 82 },
    qty: { x: left + 282, w: 42 },
    unit: { x: left + 324, w: 78 },
    total: { x: left + 402, w: contentWidth - 402 },
  };

  const tableTop = y;
  doc.rect(left, tableTop, contentWidth, 24).fill('#f1f5f9');
  doc.fillColor('#475569').font('Helvetica-Bold').fontSize(8);
  doc.text('Përshkrim', col.desc.x + 10, tableTop + 8);
  doc.text('SKU', col.sku.x + 4, tableTop + 8);
  doc.text('Sasia', col.qty.x, tableTop + 8, { width: col.qty.w, align: 'right' });
  doc.text('Çmimi', col.unit.x, tableTop + 8, { width: col.unit.w, align: 'right' });
  doc.text('Totali', col.total.x, tableTop + 8, { width: col.total.w - 10, align: 'right' });

  y = tableTop + 30;
  const rowHeight = 24;

  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i];
    if (i % 2 === 1) {
      doc.rect(left, y - 5, contentWidth, rowHeight).fill('#f8fafc');
    }
    doc.fillColor(TEXT).font('Helvetica').fontSize(9);
    doc.text(item.name, col.desc.x + 10, y, { width: col.desc.w - 14 });
    doc.fillColor(MUTED).text(item.sku, col.sku.x + 4, y, { width: col.sku.w - 8 });
    doc.fillColor(TEXT).text(String(item.quantity), col.qty.x, y, { width: col.qty.w, align: 'right' });
    doc.text(eur(item.unitPrice), col.unit.x, y, { width: col.unit.w, align: 'right' });
    doc.font('Helvetica-Bold').text(eur(item.lineTotal), col.total.x, y, {
      width: col.total.w - 10,
      align: 'right',
    });
    doc.font('Helvetica');
    y += rowHeight;
  }

  y += 10;
  doc.strokeColor(LINE).lineWidth(1).moveTo(left, y).lineTo(left + contentWidth, y).stroke();

  y += 18;
  const totalsW = 220;
  const totalsX = left + contentWidth - totalsW;
  let ty = y;

  const drawTotalRow = (label: string, value: string, options?: { bold?: boolean }) => {
    const bold = options?.bold ?? false;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9);
    doc.fillColor(bold ? TEXT : MUTED).text(label, totalsX, ty, { width: 100 });
    doc.fillColor(TEXT).text(value, totalsX + 102, ty, { width: totalsW - 102, align: 'right' });
    ty += bold ? 22 : 17;
  };

  drawTotalRow('Nëntotali', eur(input.subtotal));
  if (input.discountAmount > 0) {
    drawTotalRow(`Zbritje (${input.discountPct}%)`, `−${eur(input.discountAmount)}`);
  }
  drawTotalRow('Transporti', eur(input.shippingCost));

  ty += 6;
  doc.roundedRect(totalsX, ty, totalsW, 32, 4).fill(ACCENT);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(12);
  doc.text('TOTALI', totalsX + 14, ty + 10);
  doc.text(eur(input.total), totalsX + 14, ty + 10, { width: totalsW - 28, align: 'right' });

  const footerY = doc.page.height - PAGE_MARGIN - 40;
  doc
    .strokeColor(LINE)
    .lineWidth(1)
    .moveTo(left, footerY)
    .lineTo(left + contentWidth, footerY)
    .stroke();
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(MUTED)
    .text('Faleminderit që zgjodhët AutoService!', left, footerY + 12, {
      width: contentWidth,
      align: 'center',
    });
  doc.text('Dokument i gjeneruar elektronikisht.', left, footerY + 24, {
    width: contentWidth,
    align: 'center',
  });

  doc.end();
  return pdfDone;
}
