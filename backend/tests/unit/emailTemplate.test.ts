import { describe, expect, it } from '@jest/globals';
import { buildBrandedEmail, escapeHtml } from '../../src/lib/emailTemplate.js';

describe('emailTemplate', () => {
  it('escapes HTML in user content', () => {
    expect(escapeHtml('<script>"x"</script>')).toBe('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  });

  it('builds branded html and plain text', () => {
    const { html, text } = buildBrandedEmail({
      subject: 'Test — AutoService',
      title: 'Hello',
      paragraphs: ['Line one'],
      cta: { label: 'Click', href: 'https://example.com/path' },
    });
    expect(html).toContain('AutoService');
    expect(html).toContain('Hello');
    expect(html).toContain('https://example.com/path');
    expect(text).toContain('Line one');
    expect(text).toContain('Click: https://example.com/path');
  });
});
