import { env } from '../config/env.js';

const BRAND_NAME = 'AutoService';
const BRAND_COLOR = '#1e3a5f';
const ACCENT_COLOR = '#0d9488';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type BrandedEmailContent = {
  subject: string;
  previewText?: string;
  title: string;
  paragraphs: string[];
  /** Trusted, already-escaped HTML rendered after the paragraphs (e.g. a table). */
  bodyHtml?: string;
  /** Plain-text counterpart of bodyHtml, one entry per line. */
  bodyText?: string[];
  cta?: { label: string; href: string };
  footnote?: string;
};

export function buildBrandedEmail(content: BrandedEmailContent): { html: string; text: string } {
  const preview = escapeHtml(content.previewText ?? content.title);
  const title = escapeHtml(content.title);
  const paragraphsHtml = content.paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">${escapeHtml(p)}</p>`)
    .join('');

  const ctaHtml = content.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
  <tr>
    <td style="border-radius:6px;background:${ACCENT_COLOR};">
      <a href="${escapeHtml(content.cta.href)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${escapeHtml(content.cta.label)}</a>
    </td>
  </tr>
</table>
<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#6b7280;">Ose kopjoni këtë link në shfletuesin tuaj:</p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;word-break:break-all;"><a href="${escapeHtml(content.cta.href)}" style="color:${ACCENT_COLOR};">${escapeHtml(content.cta.href)}</a></p>`
    : '';

  const footnoteHtml = content.footnote
    ? `<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#9ca3af;">${escapeHtml(content.footnote)}</p>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="sq">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:${BRAND_COLOR};padding:24px 32px;text-align:center;">
              <span style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:0.5px;">${BRAND_NAME}</span>
              <p style="margin:8px 0 0;font-size:13px;color:rgba(255,255,255,0.85);">Pjesë &amp; shërbime automobilistike</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 20px;font-size:20px;font-weight:600;color:#111827;">${title}</h1>
              ${paragraphsHtml}
              ${content.bodyHtml ?? ''}
              ${ctaHtml}
              ${footnoteHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#9ca3af;text-align:center;">
                © ${new Date().getFullYear()} ${BRAND_NAME} ·
                <a href="${escapeHtml(env.APP_PUBLIC_URL)}" style="color:#6b7280;text-decoration:underline;">${escapeHtml(env.APP_PUBLIC_URL)}</a>
              </p>
              <p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#9ca3af;text-align:center;">
                Ky është një email automatik. Mos u përgjigjni këtij mesazhi.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    BRAND_NAME,
    '—'.repeat(40),
    content.title,
    '',
    ...content.paragraphs,
    '',
  ];
  if (content.bodyText?.length) {
    textLines.push(...content.bodyText, '');
  }
  if (content.cta) {
    textLines.push(`${content.cta.label}: ${content.cta.href}`, '');
  }
  if (content.footnote) {
    textLines.push(content.footnote, '');
  }
  textLines.push(env.APP_PUBLIC_URL);

  return { html, text: textLines.join('\n') };
}
