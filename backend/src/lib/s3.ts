import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';

let s3: S3Client | null = null;

export function getS3Client(): S3Client {
  if (!s3) {
    s3 = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY,
        secretAccessKey: env.S3_SECRET_KEY,
      },
    });
  }
  return s3;
}

function attachmentDisposition(filename: string): string {
  const safe = filename.replace(/["\\\r\n]/g, '_');
  return `attachment; filename="${safe}"`;
}

export async function uploadBuffer(
  key: string,
  body: Buffer,
  contentType: string,
  options?: { downloadFilename?: string },
): Promise<string> {
  const client = getS3Client();
  const filename = options?.downloadFilename ?? key.split('/').pop() ?? 'download';
  const normalizedKey = key.replace(/^\//, '');
  await client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: normalizedKey,
      Body: body,
      ContentType: contentType,
      ContentDisposition: attachmentDisposition(filename),
    }),
  );
  return normalizedKey;
}

export async function presignedDownloadUrl(
  key: string,
  options: { expiresInSeconds: number; downloadFilename?: string },
): Promise<string> {
  const normalizedKey = key.replace(/^\//, '');
  const filename = options.downloadFilename ?? normalizedKey.split('/').pop() ?? 'download';
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: normalizedKey,
    ResponseContentDisposition: attachmentDisposition(filename),
    ResponseContentType: 'application/pdf',
  });
  return getSignedUrl(getS3Client(), command, { expiresIn: options.expiresInSeconds });
}
