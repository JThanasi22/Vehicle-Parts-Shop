import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { COLLECTIONS, getDb } from '../../db/client.js';
import { env } from '../../config/env.js';
import { signAccessToken, signRefreshToken, verifyToken, hashToken } from '../../lib/jwt.js';
import { nextId } from '../../lib/reference.js';
import { toApiMoney } from '../../lib/money.js';
import { buildBrandedEmail } from '../../lib/emailTemplate.js';
import { sendMail } from '../../lib/mailer.js';
import { writeAuditLog } from '../../lib/audit.js';
import { AppError } from '../../types/index.js';
import type { Role } from '../../types/index.js';

interface UserDoc {
  id: number;
  email: string;
  password_hash: string;
  role: Role;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

function serializeUser(user: UserDoc) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    firstName: user.first_name,
    lastName: user.last_name,
    phone: user.phone,
    isActive: user.is_active,
    createdAt: user.created_at.toISOString(),
  };
}

async function storeRefreshToken(userId: number, token: string): Promise<void> {
  const db = getDb();
  await db.collection(COLLECTIONS.refresh_tokens).insertOne({
    user_id: userId,
    token_hash: hashToken(token),
    created_at: new Date(),
    expires_at: new Date(Date.now() + env.JWT_REFRESH_TTL * 1000),
  });
}

async function issueTokens(user: UserDoc) {
  const payload = { id: user.id, role: user.role, email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  await storeRefreshToken(user.id, refreshToken);
  return { accessToken, refreshToken };
}

export async function register(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}) {
  const db = getDb();
  const existing = await db.collection(COLLECTIONS.users).findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email already registered');
  }

  const id = await nextId('users');
  const now = new Date();
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_COST);

  const user: UserDoc = {
    id,
    email: input.email,
    password_hash: passwordHash,
    role: 'CUSTOMER',
    first_name: input.firstName,
    last_name: input.lastName,
    phone: input.phone ?? null,
    is_active: true,
    created_at: now,
    updated_at: now,
  };

  await db.collection(COLLECTIONS.users).insertOne(user);
  await db.collection(COLLECTIONS.customer_profiles).insertOne({
    user_id: id,
    tax_id: null,
    discount_tier_id: null,
    total_spent_cents: 0,
    notes: null,
  });

  const tokens = await issueTokens(user);
  await writeAuditLog({
    userId: user.id,
    action: 'USER_REGISTERED',
    entity: 'users',
    entityId: String(user.id),
  });
  return { user: serializeUser(user), ...tokens };
}

export async function login(email: string, password: string) {
  const db = getDb();
  const user = (await db.collection(COLLECTIONS.users).findOne({ email })) as UserDoc | null;
  if (!user || !user.is_active) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const tokens = await issueTokens(user);
  await writeAuditLog({
    userId: user.id,
    action: 'USER_LOGIN',
    entity: 'users',
    entityId: String(user.id),
  });
  return { user: serializeUser(user), ...tokens };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const db = getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ email, is_active: true });
  if (!user) {
    return;
  }

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');

  await db.collection(COLLECTIONS.password_reset_tokens).deleteMany({ user_id: user.id });
  await db.collection(COLLECTIONS.password_reset_tokens).insertOne({
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + 3600 * 1000),
    created_at: new Date(),
  });

  const link = `${env.APP_PUBLIC_URL}/reset-password?token=${rawToken}`;
  const { html, text } = buildBrandedEmail({
    subject: 'Rivendosja e fjalëkalimit — AutoService',
    previewText: 'Rivendosni fjalëkalimin e llogarisë AutoService',
    title: 'Rivendosja e fjalëkalimit',
    paragraphs: [
      'Kemi marrë një kërkesë për të rivendosur fjalëkalimin e llogarisë suaj.',
      'Klikoni butonin më poshtë për të zgjedhur një fjalëkalim të ri. Linku është i vlefshëm për 1 orë.',
    ],
    cta: { label: 'Rivendos fjalëkalimin', href: link },
    footnote:
      'Nëse nuk e keni kërkuar ju këtë ndryshim, mund ta injoroni këtë email. Fjalëkalimi juaj nuk do të ndryshohet.',
  });
  await sendMail({
    to: email,
    subject: 'Rivendosja e fjalëkalimit — AutoService',
    text,
    html,
  });

  await writeAuditLog({
    userId: user.id as number,
    action: 'PASSWORD_RESET_REQUESTED',
    entity: 'users',
    entityId: String(user.id),
  });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const db = getDb();
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const record = await db.collection(COLLECTIONS.password_reset_tokens).findOne({
    token_hash: tokenHash,
    expires_at: { $gt: new Date() },
  });

  if (!record) {
    throw new AppError(400, 'INVALID_TOKEN', 'Invalid or expired reset token');
  }

  const userId = record.user_id as number;
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_COST);

  await db.collection(COLLECTIONS.users).updateOne(
    { id: userId },
    { $set: { password_hash: passwordHash, updated_at: new Date() } },
  );
  await db.collection(COLLECTIONS.password_reset_tokens).deleteMany({ user_id: userId });
  await db.collection(COLLECTIONS.refresh_tokens).deleteMany({ user_id: userId });

  await writeAuditLog({
    userId,
    action: 'PASSWORD_RESET_COMPLETED',
    entity: 'users',
    entityId: String(userId),
  });
}

export async function refresh(refreshToken: string) {
  let payload;
  try {
    payload = verifyToken(refreshToken, 'refresh');
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid refresh token');
  }

  const db = getDb();
  const stored = await db.collection(COLLECTIONS.refresh_tokens).findOne({
    user_id: payload.id,
    token_hash: hashToken(refreshToken),
  });
  if (!stored) {
    throw new AppError(401, 'INVALID_TOKEN', 'Refresh token revoked or expired');
  }

  await db.collection(COLLECTIONS.refresh_tokens).deleteOne({ _id: stored._id });

  const user = (await db.collection(COLLECTIONS.users).findOne({ id: payload.id })) as UserDoc | null;
  if (!user || !user.is_active) {
    throw new AppError(401, 'INVALID_TOKEN', 'User not found or inactive');
  }

  const tokens = await issueTokens(user);
  return tokens;
}

export async function logout(userId: number, refreshToken?: string): Promise<void> {
  const db = getDb();
  if (refreshToken) {
    await db.collection(COLLECTIONS.refresh_tokens).deleteOne({
      user_id: userId,
      token_hash: hashToken(refreshToken),
    });
  } else {
    await db.collection(COLLECTIONS.refresh_tokens).deleteMany({ user_id: userId });
  }
}

export async function getMe(userId: number) {
  const db = getDb();
  const user = (await db.collection(COLLECTIONS.users).findOne({ id: userId })) as UserDoc | null;
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const profile = await db.collection(COLLECTIONS.customer_profiles).findOne({ user_id: userId });
  let tier = null;
  if (profile?.discount_tier_id) {
    tier = await db.collection(COLLECTIONS.discount_tiers).findOne({
      id: profile.discount_tier_id,
    });
  }

  return {
    user: serializeUser(user),
    profile: profile
      ? {
          taxId: profile.tax_id,
          discountTier: tier
            ? { code: tier.code, label: tier.label, percent: tier.percent }
            : null,
          totalSpent: toApiMoney(profile.total_spent_cents as number),
          notes: profile.notes,
        }
      : null,
  };
}
