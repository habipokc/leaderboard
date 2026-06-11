export interface RewardEntry {
  playerId: string;
  rank: number; // 1-based, ZREVRANGE sırasıyla aynı
}

export interface RewardResult extends RewardEntry {
  amount: number; // kuruş (D13)
}

const TOP3_PERCENT: readonly number[] = [0.2, 0.15, 0.1]; // rank1, rank2, rank3
const TAIL_SHARE = 0.55; // 4..N arası paylaşılan oran

export function calculateRewards(entries: RewardEntry[], poolKurus: number): RewardResult[] {
  if (entries.length === 0 || poolKurus <= 0) {
    return entries.map((e) => ({ ...e, amount: 0 }));
  }

  const n = entries.length;
  const tailPool = Math.floor(poolKurus * TAIL_SHARE);
  const sumWeights = entries
    .filter((e) => e.rank > 3)
    .reduce((sum, e) => sum + (n + 1 - e.rank), 0);

  const results: RewardResult[] = entries.map((e) => {
    if (e.rank <= 3) {
      return { ...e, amount: Math.floor(poolKurus * TOP3_PERCENT[e.rank - 1]) };
    }
    const weight = n + 1 - e.rank;
    const amount = sumWeights > 0 ? Math.floor((tailPool * weight) / sumWeights) : 0;
    return { ...e, amount };
  });

  // Kuruş artığı 1.'ye eklenir → Σamount === poolKurus garantisi (idempotency'nin temeli)
  const distributed = results.reduce((sum, r) => sum + r.amount, 0);
  const remainder = poolKurus - distributed;
  const rank1 = results.find((r) => r.rank === 1) ?? results[0];
  rank1.amount += remainder;

  return results;
}
