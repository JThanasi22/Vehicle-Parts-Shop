import { generateKeyPairSync } from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.PORT = '3000';
process.env.MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/autoservice_test?replicaSet=rs0';
process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
if (!process.env.JWT_PRIVATE_KEY_PEM || !process.env.JWT_PUBLIC_KEY_PEM) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  process.env.JWT_PRIVATE_KEY_PEM = privateKey;
  process.env.JWT_PUBLIC_KEY_PEM = publicKey;
}
process.env.JWT_ACCESS_TTL = '900';
process.env.JWT_REFRESH_TTL = '2592000';
process.env.BCRYPT_COST = '4';
process.env.CORS_ORIGINS = 'http://localhost:5174';
process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_placeholder';
process.env.S3_ENDPOINT = 'http://localhost:9000';
process.env.S3_REGION = 'eu-central-1';
process.env.S3_BUCKET = 'autoservice';
process.env.S3_ACCESS_KEY = 'minio';
process.env.S3_SECRET_KEY = 'minio12345';
process.env.SMTP_HOST = 'localhost';
process.env.SMTP_PORT = '1025';
process.env.SMTP_FROM = 'no-reply@autoservice.al';
process.env.PUBLIC_API_RATE_LIMIT_PER_MIN = '60';
process.env.APP_PUBLIC_URL = 'http://localhost:5174';
