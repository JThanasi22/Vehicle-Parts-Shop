import { COLLECTIONS, getDb } from '../../db/client.js';
import { centsToDecimal, round2, decimalToCents, toApiMoney } from '../../lib/money.js';
import { writeAuditLog } from '../../lib/audit.js';

export interface DiscountResult {
  tierCode: string;
  tierPercent: number;
  volumeBonusPercent: number;
  totalPercent: number;
  amountCents: number;
}

/** Tunable parameters for the per-order volume bonus, stored in cents/percent. */
export interface VolumeBonusConfig {
  /** Subtotal (cents) that must be exceeded before any bonus applies. */
  thresholdCents: number;
  /** Additional subtotal (cents) that earns each extra +1%. */
  stepCents: number;
  /** Maximum volume bonus percent. */
  maxPercent: number;
  /** Overall cap on the combined (tier + volume) discount percent. */
  maxTotalPercent: number;
}

/** Defaults preserve the historical hardcoded behaviour: +1% per 500 above 500, max 5%, total cap 20%. */
export const DEFAULT_VOLUME_BONUS: VolumeBonusConfig = {
  thresholdCents: 50000,
  stepCents: 50000,
  maxPercent: 5,
  maxTotalPercent: 20,
};

const SETTINGS_KEY = 'discount_config';

export async function getVolumeBonusConfig(): Promise<VolumeBonusConfig> {
  const db = getDb();
  const doc = await db.collection(COLLECTIONS.settings).findOne({ key: SETTINGS_KEY });
  if (!doc) return { ...DEFAULT_VOLUME_BONUS };
  return {
    thresholdCents: (doc.threshold_cents as number) ?? DEFAULT_VOLUME_BONUS.thresholdCents,
    stepCents: (doc.step_cents as number) ?? DEFAULT_VOLUME_BONUS.stepCents,
    maxPercent: (doc.max_percent as number) ?? DEFAULT_VOLUME_BONUS.maxPercent,
    maxTotalPercent: (doc.max_total_percent as number) ?? DEFAULT_VOLUME_BONUS.maxTotalPercent,
  };
}

/** Exposes the volume-bonus config to the API as money/percent values. */
export async function getVolumeBonusConfigApi() {
  const config = await getVolumeBonusConfig();
  return {
    threshold: toApiMoney(config.thresholdCents),
    step: toApiMoney(config.stepCents),
    maxPercent: config.maxPercent,
    maxTotalPercent: config.maxTotalPercent,
  };
}

export async function updateVolumeBonusConfig(
  input: Partial<{ threshold: number; step: number; maxPercent: number; maxTotalPercent: number }>,
  actorUserId?: number,
) {
  const db = getDb();
  const current = await getVolumeBonusConfig();
  const next: VolumeBonusConfig = {
    thresholdCents:
      input.threshold !== undefined ? decimalToCents(input.threshold) : current.thresholdCents,
    stepCents: input.step !== undefined ? decimalToCents(input.step) : current.stepCents,
    maxPercent: input.maxPercent !== undefined ? input.maxPercent : current.maxPercent,
    maxTotalPercent:
      input.maxTotalPercent !== undefined ? input.maxTotalPercent : current.maxTotalPercent,
  };

  await db.collection(COLLECTIONS.settings).updateOne(
    { key: SETTINGS_KEY },
    {
      $set: {
        key: SETTINGS_KEY,
        threshold_cents: next.thresholdCents,
        step_cents: next.stepCents,
        max_percent: next.maxPercent,
        max_total_percent: next.maxTotalPercent,
      },
    },
    { upsert: true },
  );

  await writeAuditLog({
    userId: actorUserId ?? null,
    action: 'DISCOUNT_CONFIG_UPDATED',
    entity: 'settings',
    entityId: SETTINGS_KEY,
  });

  return {
    threshold: toApiMoney(next.thresholdCents),
    step: toApiMoney(next.stepCents),
    maxPercent: next.maxPercent,
    maxTotalPercent: next.maxTotalPercent,
  };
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

  const config = await getVolumeBonusConfig();
  return resolveDiscountSync(tierPercent, tierCode, subtotalCents, config);
}

export function resolveDiscountSync(
  tierPercent: number,
  tierCode: string,
  subtotalCents: number,
  config: VolumeBonusConfig = DEFAULT_VOLUME_BONUS,
): DiscountResult {
  const subtotal = centsToDecimal(subtotalCents);
  const volumeBonusPercent = Math.min(
    config.maxPercent,
    Math.floor(Math.max(0, subtotalCents - config.thresholdCents) / config.stepCents),
  );
  const totalPercent = Math.min(config.maxTotalPercent, tierPercent + volumeBonusPercent);
  const amount = round2(subtotal.mul(totalPercent).div(100));

  return {
    tierCode,
    tierPercent,
    volumeBonusPercent,
    totalPercent,
    amountCents: decimalToCents(amount),
  };
}
