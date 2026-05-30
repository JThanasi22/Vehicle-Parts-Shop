import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { parse as parseYaml } from 'yaml';
import { env } from '../config/env.js';

export function loadOpenApiSpec(): Record<string, unknown> {
  const candidates = [
    join(process.cwd(), 'docs', 'openapi.yaml'),
    join(process.cwd(), '..', 'docs', 'openapi.yaml'),
  ];
  const specPath = candidates.find((p) => existsSync(p));
  if (!specPath) {
    throw new Error('openapi.yaml not found');
  }
  const raw = readFileSync(specPath, 'utf8');
  const spec = parseYaml(raw) as Record<string, unknown>;
  const apiOrigin = env.VITE_API_URL.replace(/\/$/, '');
  spec.servers = [{ url: `${apiOrigin}/public/v1`, description: 'API base (VITE_API_URL)' }];
  return spec;
}
