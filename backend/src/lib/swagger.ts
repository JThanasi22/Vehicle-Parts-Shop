import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { parse as parseYaml } from 'yaml';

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
  return parseYaml(raw) as Record<string, unknown>;
}
