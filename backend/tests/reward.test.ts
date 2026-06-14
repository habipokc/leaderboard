import { describe, expect, it } from "vitest";
import { calculateRewards, type RewardEntry } from "../src/services/reward.service.js";

function top100(): RewardEntry[] {
  return Array.from({ length: 100 }, (_, i) => ({ playerId: `p${i + 1}`, rank: i + 1 }));
}

describe("calculateRewards", () => {
  it("distributes the entire pool with no leftover kurus", () => {
    const result = calculateRewards(top100(), 1_000_000n);
    const total = result.reduce((sum, r) => sum + r.amount, 0n);
    expect(total).toBe(1_000_000n);
  });

  it("matches the plan's fixed percentages for ranks 2 and 3 (rank1 absorbs remainder)", () => {
    const result = calculateRewards(top100(), 1_000_000n);
    const byRank = new Map(result.map((r) => [r.rank, r.amount]));
    expect(byRank.get(1)! >= 200_000n).toBe(true);
    expect(byRank.get(2)).toBe(150_000n);
    expect(byRank.get(3)).toBe(100_000n);
  });

  it("uses Sigma(w)=4753 for N=100 as specified in the plan (rank4 and rank100 shares)", () => {
    const pool = 475_300n;
    const result = calculateRewards(top100(), pool);
    const byRank = new Map(result.map((r) => [r.rank, r.amount]));
    const tailPool = (pool * 55n) / 100n;
    expect(byRank.get(4)).toBe((tailPool * 97n) / 4753n);
    expect(byRank.get(100)).toBe((tailPool * 1n) / 4753n);
  });

  it("amounts are non-increasing across the linear-decay tail (ranks 4..100)", () => {
    const result = calculateRewards(top100(), 1_000_000n).sort((a, b) => a.rank - b.rank);
    for (let r = 4; r < 100; r++) {
      expect(result[r - 1].amount >= result[r].amount).toBe(true);
    }
  });

  it("is fully monotonic rank1..rank100 for a realistic pool size", () => {
    const result = calculateRewards(top100(), 1_000_000n).sort((a, b) => a.rank - b.rank);
    for (let r = 1; r < 100; r++) {
      expect(result[r - 1].amount >= result[r].amount).toBe(true);
    }
  });

  it("returns an all-zero distribution for an empty pool", () => {
    const result = calculateRewards(top100(), 0n);
    expect(result.every((r) => r.amount === 0n)).toBe(true);
  });

  it("handles fewer than 100 entries and still totals the pool", () => {
    const entries = top100().slice(0, 5); // ranks 1..5
    const result = calculateRewards(entries, 10_000n);
    const total = result.reduce((sum, r) => sum + r.amount, 0n);
    expect(total).toBe(10_000n);
  });

  // Çok büyük havuz: number olsaydı 2^53'ü aşıp hassasiyet kaybederdi; BigInt tam kalır
  // ve Σ === havuz garantisi korunur (idempotency'nin "tek kuruş bile kaçmaz" temeli).
  it("stays exact and totals the pool for a pool far beyond 2^53 kurus", () => {
    const huge = 9_007_199_254_740_993_000n; // > Number.MAX_SAFE_INTEGER
    const result = calculateRewards(top100(), huge);
    const total = result.reduce((sum, r) => sum + r.amount, 0n);
    expect(total).toBe(huge);
  });

  // Az-oyunculu hafta: payda gerçek kazanan sayısına (n+1-rank) göre ölçeklenmeli,
  // sabit 101'e değil. Aksi halde kuyruğun bir kısmı eksik dağıtılıp para rank1'e
  // kayar (oranlar bozulur). Bu testler dinamik paydayı kilitler.
  describe("fewer-than-100 winners scale the denominator dynamically", () => {
    function firstN(n: number): RewardEntry[] {
      return Array.from({ length: n }, (_, i) => ({ playerId: `p${i + 1}`, rank: i + 1 }));
    }

    it("still distributes the whole pool exactly for N=40", () => {
      const result = calculateRewards(firstN(40), 1_000_000n);
      const total = result.reduce((sum, r) => sum + r.amount, 0n);
      expect(total).toBe(1_000_000n);
    });

    it("keeps the tail monotonic for N=40 (no rank starved)", () => {
      const result = calculateRewards(firstN(40), 1_000_000n).sort((a, b) => a.rank - b.rank);
      for (let r = 4; r < 40; r++) {
        expect(result[r - 1].amount >= result[r].amount).toBe(true);
      }
      // Son kazanan (rank40) ağırlık 1 ile pozitif pay almalı — kuyruğun ucu açken.
      expect(result[39].amount > 0n).toBe(true);
    });

    it("uses weight n+1-rank, not a fixed 101 (rank39 ~= 2x rank40 at N=40)", () => {
      const result = calculateRewards(firstN(40), 10_000_000n).sort((a, b) => a.rank - b.rank);
      const rank39 = Number(result[38].amount); // dinamik ağırlık 2
      const rank40 = Number(result[39].amount); // dinamik ağırlık 1
      // Dinamik paydada oran ~2.0; sabit 101-rank olsaydı ~1.016 olurdu.
      expect(rank39 / rank40).toBeGreaterThan(1.8);
      expect(rank39 / rank40).toBeLessThan(2.2);
    });
  });
});
