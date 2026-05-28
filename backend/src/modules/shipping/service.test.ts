import { jest } from '@jest/globals';

const mockGet = jest.fn<() => Promise<string | null>>();
const mockSet = jest.fn<() => Promise<'OK'>>();
jest.unstable_mockModule('../../lib/redis.js', () => ({
  getRedis: () => ({ get: mockGet, set: mockSet }),
  disconnectRedis: jest.fn(),
}));

const mockDistanceKm = jest.fn<(origin: unknown, dest: unknown) => Promise<number>>();
jest.unstable_mockModule('../../lib/maps.js', () => ({
  distanceKm: mockDistanceKm,
}));

const collections: Record<string, { findOne: jest.Mock; find: jest.Mock }> = {
  addresses: { findOne: jest.fn(), find: jest.fn() },
  warehouses: { findOne: jest.fn(), find: jest.fn() },
  parts: { findOne: jest.fn(), find: jest.fn() },
  shipping_zones: { findOne: jest.fn(), find: jest.fn() },
};

function makeCursor(items: unknown[]) {
  return {
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    toArray: jest.fn().mockResolvedValue(items as never),
  };
}

jest.unstable_mockModule('../../db/client.js', () => ({
  COLLECTIONS: {
    addresses: 'addresses',
    warehouses: 'warehouses',
    parts: 'parts',
    shipping_zones: 'shipping_zones',
  },
  getDb: () => ({
    collection: (name: string) => collections[name],
  }),
}));

const { computeShippingQuote } = await import('./service.js');

describe('shipping service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue(null);
    mockSet.mockResolvedValue('OK');

    collections.warehouses!.findOne.mockResolvedValue({
      id: 1,
      latitude: 41.3275,
      longitude: 19.8187,
    } as never);
    collections.parts!.find.mockReturnValue(
      makeCursor([{ id: 1, sku: 'BRK-0123', base_price_cents: 4250, is_active: true }]),
    );
    collections.shipping_zones!.find.mockImplementation(() =>
      makeCursor([
        { id: 1, name: 'Tirana qytet', base_fee_cents: 100, per_km_fee_cents: 10, max_km: 15 },
        { id: 2, name: 'Periferi e qarkut', base_fee_cents: 200, per_km_fee_cents: 15, max_km: 100 },
        { id: 3, name: 'Jashtë qarkut', base_fee_cents: 500, per_km_fee_cents: 20, max_km: null },
      ]),
    );
  });

  it('uses Tirana qytet zone for short distance', async () => {
    collections.addresses!.findOne.mockResolvedValue({
      id: 1,
      latitude: 41.33,
      longitude: 19.82,
    } as never);
    mockDistanceKm.mockResolvedValue(10);

    const quote = await computeShippingQuote(1, 1, [{ partId: 1, quantity: 1 }]);

    expect(quote.zoneId).toBe(1);
    expect(quote.zoneName).toBe('Tirana qytet');
    expect(quote.carrier).toBe('Posta Shqiptare');
    expect(quote.costCents).toBe(200);
  });

  it('uses Periferi zone for medium distance', async () => {
    collections.addresses!.findOne.mockResolvedValue({
      id: 1,
      latitude: 41.5,
      longitude: 19.9,
    } as never);
    mockDistanceKm.mockResolvedValue(50);
    collections.shipping_zones!.find.mockReturnValue(
      makeCursor([
        { id: 2, name: 'Periferi e qarkut', base_fee_cents: 200, per_km_fee_cents: 15, max_km: 100 },
      ]),
    );

    const quote = await computeShippingQuote(1, 1, [{ partId: 1, quantity: 1 }]);

    expect(quote.zoneId).toBe(2);
    expect(quote.carrier).toBe('Posta Shqiptare');
  });

  it('uses Jashtë qarkut zone for long distance', async () => {
    collections.addresses!.findOne.mockResolvedValue({
      id: 1,
      latitude: 42.0,
      longitude: 20.5,
    } as never);
    mockDistanceKm.mockResolvedValue(150);
    collections.shipping_zones!.find.mockReturnValue(
      makeCursor([
        { id: 3, name: 'Jashtë qarkut', base_fee_cents: 500, per_km_fee_cents: 20, max_km: null },
      ]),
    );

    const quote = await computeShippingQuote(1, 1, [{ partId: 1, quantity: 1 }]);

    expect(quote.zoneId).toBe(3);
    expect(quote.carrier).toBe('DHL');
    expect(quote.etaDays).toBe('1');
  });

  it('rejects address missing coordinates', async () => {
    collections.addresses!.findOne.mockResolvedValue({
      id: 1,
      latitude: null,
      longitude: null,
    } as never);

    await expect(computeShippingQuote(1, 1, [{ partId: 1, quantity: 1 }])).rejects.toMatchObject({
      code: 'ADDRESS_MISSING_COORDS',
      statusCode: 400,
    });
  });

  it('caches distance on second call', async () => {
    collections.addresses!.findOne.mockResolvedValue({
      id: 1,
      latitude: 41.33,
      longitude: 19.82,
    } as never);
    mockDistanceKm.mockResolvedValue(10);
    mockGet.mockResolvedValueOnce(null).mockResolvedValueOnce('10');

    await computeShippingQuote(1, 1, [{ partId: 1, quantity: 1 }]);
    await computeShippingQuote(1, 1, [{ partId: 1, quantity: 1 }]);

    expect(mockDistanceKm).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledWith('dist:v1:1:1', '10', 'EX', 86400);
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
