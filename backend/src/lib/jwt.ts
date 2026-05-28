import { createHash } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AuthUser, Role } from '../types/index.js';

interface TokenPayload {
  sub: number;
  role: Role;
  email: string;
  type: 'access' | 'refresh';
}

export function signAccessToken(user: { id: number; role: Role; email: string }): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, type: 'access' },
    env.JWT_PRIVATE_KEY_PEM,
    { algorithm: 'RS256', expiresIn: env.JWT_ACCESS_TTL },
  );
}

export function signRefreshToken(user: { id: number; role: Role; email: string }): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, type: 'refresh' },
    env.JWT_PRIVATE_KEY_PEM,
    { algorithm: 'RS256', expiresIn: env.JWT_REFRESH_TTL },
  );
}

export function verifyToken(token: string, type: 'access' | 'refresh'): AuthUser {
  const payload = jwt.verify(token, env.JWT_PUBLIC_KEY_PEM, {
    algorithms: ['RS256'],
  }) as unknown as TokenPayload;
  if (payload.type !== type) {
    throw new Error('Invalid token type');
  }
  return { id: payload.sub, role: payload.role, email: payload.email };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
