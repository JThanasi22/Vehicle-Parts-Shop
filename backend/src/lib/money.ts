import { Decimal } from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export { Decimal };

export function centsToDecimal(cents: number): Decimal {
  return new Decimal(cents).div(100);
}

export function decimalToCents(value: Decimal | string | number): number {
  return new Decimal(value).mul(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function round2(value: Decimal | string | number): Decimal {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toMoneyNumber(value: Decimal): number {
  return round2(value).toNumber();
}

export function toApiMoney(cents: number): number {
  return toMoneyNumber(centsToDecimal(cents));
}
