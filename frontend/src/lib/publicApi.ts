export const PUBLIC_API_RATE_LIMIT = 60;

export interface ApiScopeDefinition {
  id: string;
  labelKey: string;
  descKey: string;
  endpoints: Array<{ method: string; path: string; descKey: string }>;
}

export const API_SCOPES: ApiScopeDefinition[] = [
  {
    id: 'parts.read',
    labelKey: 'admin.apiScopePartsRead',
    descKey: 'admin.apiScopePartsReadDesc',
    endpoints: [
      { method: 'GET', path: '/parts', descKey: 'admin.apiEndpointPartsList' },
      { method: 'GET', path: '/parts/:sku/price', descKey: 'admin.apiEndpointPartPrice' },
    ],
  },
  {
    id: 'shipping.read',
    labelKey: 'admin.apiScopeShippingRead',
    descKey: 'admin.apiScopeShippingReadDesc',
    endpoints: [
      { method: 'POST', path: '/shipping/quote', descKey: 'admin.apiEndpointShippingQuote' },
    ],
  },
];

function apiOrigin(): string {
  return (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function getPublicApiBaseUrl(): string {
  return `${apiOrigin()}/public/v1`;
}

export function getPublicApiDocsUrl(): string {
  return `${apiOrigin()}/public/docs`;
}

export function buildHealthExample(): string {
  return `curl "${getPublicApiBaseUrl()}/health"`;
}

export function buildPartPriceExample(): string {
  return `curl -H "X-API-Key: YOUR_KEY" "${getPublicApiBaseUrl()}/parts/BRK-0123/price?qty=2"`;
}

export function buildShippingExample(): string {
  const body = JSON.stringify({
    destination: {
      city: 'Tirana',
      postal_code: '1001',
      latitude: 41.3275,
      longitude: 19.8187,
    },
    items: [{ sku: 'BRK-0123', qty: 2 }],
  });
  return `curl -X POST -H "X-API-Key: YOUR_KEY" -H "Content-Type: application/json" -d '${body}' "${getPublicApiBaseUrl()}/shipping/quote"`;
}
