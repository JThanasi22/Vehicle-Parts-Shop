export interface PaginationParams {
  page: number;
  pageSize: number;
}

export function parsePagination(query: {
  page?: number | string;
  pageSize?: number | string;
}): PaginationParams {
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
  return { page, pageSize };
}

export function skipLimit({ page, pageSize }: PaginationParams): {
  skip: number;
  limit: number;
} {
  return { skip: (page - 1) * pageSize, limit: pageSize };
}
