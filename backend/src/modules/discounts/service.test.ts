import bcrypt from 'bcrypt';
import { resolveDiscountSync } from './service.js';
import { decimalToCents, toApiMoney } from '../../lib/money.js';

describe('discounts service', () => {
  describe('resolveDiscountSync', () => {
    it.each<[number, number, string, number, number]>([
      [0, 0, 'NONE', 0, 0],
      [10000, 0, 'NONE', 0, 0],
      [50000, 0, 'NONE', 0, 0],
      [99900, 0, 'NONE', 0, 0],
      [100000, 0, 'NONE', 1, 1000],
      [500000, 0, 'NONE', 5, 25000],
      [10000000, 0, 'NONE', 5, 500000],
    ])(
      'subtotal %i cents with no tier yields volumeBonus %i and amount %i',
      (subtotalCents, tierPercent, tierCode, expectedVolume, expectedAmountCents) => {
        const result = resolveDiscountSync(tierPercent, tierCode, subtotalCents);
        expect(result.volumeBonusPercent).toBe(expectedVolume);
        expect(result.amountCents).toBe(expectedAmountCents);
      },
    );

    it('applies tier percent for BRONZE', () => {
      const result = resolveDiscountSync(3, 'BRONZE', decimalToCents(1000));
      expect(result.tierCode).toBe('BRONZE');
      expect(result.tierPercent).toBe(3);
      expect(result.totalPercent).toBe(4);
      expect(result.amountCents).toBe(decimalToCents(40));
    });

    it.each<[string, number]>([
      ['BRONZE', 3],
      ['SILVER', 6],
      ['GOLD', 9],
      ['PLATINUM', 12],
    ])('includes %s tier percent', (code, percent) => {
      const result = resolveDiscountSync(percent, code, decimalToCents(100));
      expect(result.tierCode).toBe(code);
      expect(result.tierPercent).toBe(percent);
      expect(result.amountCents).toBe(decimalToCents(percent));
    });

    it('caps total discount at 20%', () => {
      const result = resolveDiscountSync(16, 'CUSTOM', decimalToCents(5000));
      expect(result.totalPercent).toBe(20);
      expect(result.amountCents).toBe(decimalToCents(1000));
    });

    it('rounds discount amount half-up to 2 decimals', () => {
      const result = resolveDiscountSync(3, 'BRONZE', 3333);
      expect(toApiMoney(result.amountCents)).toBe(1.0);
    });
  });
});
