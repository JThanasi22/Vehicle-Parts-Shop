import { env } from '../config/env.js';
import { presignedDownloadUrl, uploadBuffer } from './s3.js';

const PLACEHOLDER_KEY_PATTERNS = [
  /^your_/i,
  /placeholder/i,
  /^changeme$/i,
  /^xxx+$/i,
];

export const INVOICE_PRESIGN_EMAIL_SECONDS = 7 * 24 * 60 * 60;
export const INVOICE_PRESIGN_API_SECONDS = 60 * 60;

export function getS3CredentialWarnings(): string[] {
  const accessKey = env.S3_ACCESS_KEY;
  const secretKey = env.S3_SECRET_KEY;
  const warnings: string[] = [];

  if (accessKey.includes(':')) {
    warnings.push(
      'S3_ACCESS_KEY must be only the Backblaze keyID (no "keyID:secret" combined string).',
    );
  }
  if (accessKey.length > 32) {
    warnings.push(
      'S3_ACCESS_KEY looks too long — for B2 put the keyID here (about 25 characters), not the application key secret.',
    );
  }
  if (secretKey.length < 20) {
    warnings.push('S3_SECRET_KEY looks too short — paste the full B2 application key.');
  }
  if (accessKey.length > 32 && secretKey.length < 30) {
    warnings.push(
      'S3_ACCESS_KEY and S3_SECRET_KEY look swapped — keyID is short, application key is long.',
    );
  }

  return warnings;
}

export function isS3Configured(): boolean {
  const accessKey = env.S3_ACCESS_KEY;
  const secretKey = env.S3_SECRET_KEY;
  if (!accessKey || !secretKey) return false;
  if (PLACEHOLDER_KEY_PATTERNS.some((p) => p.test(accessKey) || p.test(secretKey))) {
    return false;
  }
  if (accessKey.length < 8) return false;
  return true;
}

export function resolveInvoiceStorageKey(doc: Record<string, unknown>): string {
  const stored = String(doc.pdf_url ?? '').trim();
  if (stored.startsWith('invoices/')) {
    return stored;
  }
  const fromUrl = stored.match(/invoices\/\d+\/[^/?#]+\.pdf/i);
  if (fromUrl) {
    return fromUrl[0];
  }
  const number = String(doc.number);
  const issuedAt = doc.issued_at as Date;
  const year = new Date(issuedAt).getUTCFullYear();
  return `invoices/${year}/${number}.pdf`;
}

export async function presignedInvoiceDownloadUrl(
  doc: Record<string, unknown>,
  purpose: 'email' | 'api',
): Promise<string> {
  const key = resolveInvoiceStorageKey(doc);
  const filename = key.split('/').pop() ?? 'invoice.pdf';
  const expiresInSeconds =
    purpose === 'email' ? INVOICE_PRESIGN_EMAIL_SECONDS : INVOICE_PRESIGN_API_SECONDS;
  return presignedDownloadUrl(key, { expiresInSeconds, downloadFilename: filename });
}

export async function storePdfBuffer(key: string, body: Buffer): Promise<string> {
  if (!isS3Configured()) {
    throw new Error('S3 is not configured — invoice PDFs require object storage');
  }
  const filename = key.split('/').pop() ?? 'invoice.pdf';
  return uploadBuffer(key, body, 'application/pdf', { downloadFilename: filename });
}
