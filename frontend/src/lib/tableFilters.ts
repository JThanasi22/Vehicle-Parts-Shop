export function normalizeSearch(q: string): string {
  return q.trim().toLowerCase();
}

export function matchesSearch(
  q: string,
  ...values: Array<string | number | null | undefined>
): boolean {
  const needle = normalizeSearch(q);
  if (!needle) return true;
  return values.some((v) => String(v ?? '').toLowerCase().includes(needle));
}

export function filterTableRows<T>(
  rows: T[],
  q: string,
  getters: Array<(row: T) => string | number | null | undefined>,
): T[] {
  const needle = normalizeSearch(q);
  if (!needle) return rows;
  return rows.filter((row) => getters.some((g) => matchesSearch(needle, g(row))));
}
