import { config } from 'dotenv';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const configDir = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(configDir, '../../../.env') });
config({ path: resolve(configDir, '../../.env'), override: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  MONGODB_URI: z.string().min(1),
  REDIS_URL: z.string().optional().default(''),
  JWT_PRIVATE_KEY_PEM: z.string().min(1),
  JWT_PUBLIC_KEY_PEM: z.string().min(1),
  JWT_ACCESS_TTL: z.coerce.number().default(900),
  JWT_REFRESH_TTL: z.coerce.number().default(2592000),
  BCRYPT_COST: z.coerce.number().default(12),
  CORS_ORIGINS: z.string().default('http://localhost:5174'),
  STRIPE_SECRET_KEY: z.string().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().min(1),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  S3_ENDPOINT: z.string().min(1).transform((s) => s.trim().replace(/\/$/, '')),
  S3_REGION: z.string().default('eu-central-1').transform((s) => s.trim()),
  S3_BUCKET: z.string().min(1).transform((s) => s.trim()),
  S3_ACCESS_KEY: z.string().min(1).transform((s) => s.trim()),
  S3_SECRET_KEY: z.string().min(1).transform((s) => s.trim()),
  S3_PUBLIC_BASE_URL: z.string().url().optional(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().email(),
  PUBLIC_API_RATE_LIMIT_PER_MIN: z.coerce.number().default(60),
  APP_PUBLIC_URL: z.string().url().default('http://localhost:5174'),
  VITE_API_URL: z.string().url().default('http://localhost:3000'),
});

export type Env = z.infer<typeof envSchema>;

function normalizePem(value: string): string {
  return value.replace(/\\n/g, '\n');
}

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  return {
    ...parsed.data,
    JWT_PRIVATE_KEY_PEM: normalizePem(parsed.data.JWT_PRIVATE_KEY_PEM),
    JWT_PUBLIC_KEY_PEM: normalizePem(parsed.data.JWT_PUBLIC_KEY_PEM),
  };
}

export const env = loadEnv();

export function corsOrigins(): string[] {
  return env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
}
