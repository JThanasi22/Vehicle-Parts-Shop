import { fileURLToPath } from 'url';
import { COLLECTIONS, connectDb, getDb } from '../db/client.js';
import { logger } from '../config/logger.js';

const ELIGIBLE_STATUSES = ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'];

export async function run(): Promise<void> {
  const db = getDb();
  const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

  const spendByUser = await db
    .collection(COLLECTIONS.orders)
    .aggregate<{ _id: number; totalCents: number }>([
      {
        $match: {
          status: { $in: ELIGIBLE_STATUSES },
          created_at: { $gte: cutoff },
        },
      },
      { $group: { _id: '$user_id', totalCents: { $sum: '$total_cents' } } },
    ])
    .toArray();

  const spendMap = new Map(spendByUser.map((row) => [row._id, row.totalCents]));

  const tiers = await db
    .collection(COLLECTIONS.discount_tiers)
    .find()
    .sort({ min_yearly_spend_cents: 1 })
    .toArray();

  const profiles = await db.collection(COLLECTIONS.customer_profiles).find().toArray();
  let updated = 0;

  for (const profile of profiles) {
    const userId = profile.user_id as number;
    const totalCents = spendMap.get(userId) ?? 0;

    let matchedTierId: number | null = null;
    for (const tier of tiers) {
      if ((tier.min_yearly_spend_cents as number) <= totalCents) {
        matchedTierId = tier.id as number;
      }
    }

    await db.collection(COLLECTIONS.customer_profiles).updateOne(
      { user_id: userId },
      { $set: { discount_tier_id: matchedTierId, total_spent_cents: totalCents } },
    );
    updated += 1;
  }

  logger.info({ updated, usersWithSpend: spendByUser.length }, 'Discount tiers recomputed');
}

async function main(): Promise<void> {
  await connectDb();
  await run();
  process.exit(0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    logger.error({ err }, 'recomputeTiers failed');
    process.exit(1);
  });
}
