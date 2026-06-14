export interface RewardEntry {
  playerId: string;
  rank: number; // 1-based, ZREVRANGE sırasıyla aynı
}

export interface RewardResult extends RewardEntry {
  amount: bigint; // kuruş (D13) — tam integer, float aritmetiği yok
}

const TOP3_PERCENT: readonly bigint[] = [20n, 15n, 10n]; // rank1, rank2, rank3 (yüzde)
const TAIL_PERCENT = 55n; // 4..N arası paylaşılan oran (yüzde)

// Tüm hesap BigInt ile yapılır: havuz Redis'te integer kuruş (D13), bölüşüm de integer
// olmalı — `pool * 0.20` gibi float çarpımı yok. BigInt bölme zaten taban-yuvarlar (floor),
// bilye artıkları aşağıda rank1'e foldlanır → Σamount === poolKurus garantisi (idempotency).
export function calculateRewards(entries: RewardEntry[], poolKurus: bigint): RewardResult[] {
  if (entries.length === 0 || poolKurus <= 0n) {
    return entries.map((e) => ({ ...e, amount: 0n }));
  }

  const n = BigInt(entries.length);
  const tailPool = (poolKurus * TAIL_PERCENT) / 100n;
  const sumWeights = entries
    .filter((e) => e.rank > 3)
    .reduce((sum, e) => sum + (n + 1n - BigInt(e.rank)), 0n);

  const results: RewardResult[] = entries.map((e) => {
    if (e.rank <= 3) {
      return { ...e, amount: (poolKurus * TOP3_PERCENT[e.rank - 1]) / 100n };
    }
    const weight = n + 1n - BigInt(e.rank);
    const amount = sumWeights > 0n ? (tailPool * weight) / sumWeights : 0n;
    return { ...e, amount };
  });

  // Kuruş artığı 1.'ye eklenir → Σamount === poolKurus garantisi (idempotency'nin temeli)
  const distributed = results.reduce((sum, r) => sum + r.amount, 0n);
  const remainder = poolKurus - distributed;
  const rank1 = results.find((r) => r.rank === 1) ?? results[0];
  rank1.amount += remainder;

  return results;
}
