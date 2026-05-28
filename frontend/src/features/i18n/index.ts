import { sq } from './sq';

type NestedValue<T> = T extends string
  ? string
  : T extends Record<string, unknown>
    ? { [K in keyof T]: NestedValue<T[K]> }[keyof T]
    : never;

export type TranslationKey = NestedValue<typeof sq>;

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

export function t(key: string): string {
  return getNestedValue(sq as unknown as Record<string, unknown>, key) ?? key;
}

export function useI18n() {
  return { t, sq };
}
