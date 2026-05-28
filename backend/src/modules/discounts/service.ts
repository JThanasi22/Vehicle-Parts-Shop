import { COLLECTIONS, getDb } from '../../db/client.js';
import { centsToDecimal, round2, decimalToCents } from '../../lib/money.js';

export interface DiscountResult {
  tierCode: string;
  tierPercent: number;
  volumeBonusPercent: number;
  totalPercent: number;
  amountCents: number;
}

export async function resolveDiscount(
  userId: number,
  subtotalCents: number,
): Promise<DiscountResult> {
  const db = getDb();
  const profile = await db.collection(COLLECTIONS.customer_profiles).findOne({ user_id: userId });

  let tierPercent = 0;
  let tierCode = 'NONE';

  if (profile?.discount_tier_id) {
    const tier = await db.collection(COLLECTIONS.discount_tiers).findOne({
      id: profile.discount_tier_id,
    });
    if (tier) {
      tierPercent = tier.percent as number;
      tierCode = tier.code as string;
    }
  }

  const subtotal = centsToDecimal(subtotalCents);
  const subtotalNum = subtotal.toNumber();
  const volumeBonusPercent = Math.min(
    5,
    Math.floor(Math.max(0, subtotalNum - 500) / 500),
  );
  const totalPercent = Math.min(20, tierPercent + volumeBonusPercent);
  const amount = round2(subtotal.mul(totalPercent).div(100));

  return {
    tierCode,
    tierPercent,
    volumeBonusPercent,
    totalPercent,
    amountCents: decimalToCents(amount),
  };
}

export function resolveDiscountSync(
  tierPercent: number,
  tierCode: string,
  subtotalCents: number,
): DiscountResult {
  const subtotal = centsToDecimal(subtotalCents);
  const subtotalNum = subtotal.toNumber();
  const volumeBonusPercent = Math.min(
    5,
    Math.floor(Math.max(0, subtotalNum - 500) / 500),
  );
  const totalPercent = Math.min(20, tierPercent + volumeBonusPercent);
  const amount = round2(subtotal.mul(totalPercent).div(100));

  return {
    tierCode,
    tierPercent,
    volumeBonusPercent,
    totalPercent,
    amountCents: decimalToCents(amount),
  };
}
