import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    const useAuth = Boolean(env.SMTP_USER && env.SMTP_PASS);
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      ...(useAuth ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
    });
  }
  return transporter;
}

export async function sendMail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  await getTransporter().sendMail({
    from: `"AutoService" <${env.SMTP_FROM}>`,
    ...options,
  });
}

export type SmtpHealthResult = {
  configured: boolean;
  ok: boolean;
  latencyMs?: number;
  host?: string;
  port?: number;
  message: string;
};

const DEV_SMTP_HOSTS = new Set(['mailhog', 'localhost', '127.0.0.1']);

export async function checkSmtpHealth(): Promise<SmtpHealthResult> {
  const host = env.SMTP_HOST.trim();
  const port = env.SMTP_PORT;

  if (!host || !env.SMTP_FROM) {
    return {
      configured: false,
      ok: false,
      message: 'SMTP_HOST or SMTP_FROM is not set',
    };
  }

  const useAuth = Boolean(env.SMTP_USER && env.SMTP_PASS);
  const testTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    ...(useAuth ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
  });

  try {
    const start = Date.now();
    await testTransporter.verify();
    const latencyMs = Date.now() - start;
    testTransporter.close();

    let message = `Connected to ${host}:${port}`;
    if (DEV_SMTP_HOSTS.has(host.toLowerCase())) {
      message += ' (development host — not suitable for production)';
    } else if (!useAuth) {
      message += ' (no SMTP authentication configured)';
    }

    return {
      configured: true,
      ok: true,
      latencyMs,
      host,
      port,
      message,
    };
  } catch (err) {
    testTransporter.close();
    const detail = err instanceof Error ? err.message : 'SMTP connection failed';
    return {
      configured: true,
      ok: false,
      host,
      port,
      message: `${host}:${port} — ${detail}`,
    };
  }
}
