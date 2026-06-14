import { getRedis } from "../lib/redis.js";
import { getMongo } from "../lib/mongo.js";
import { getPrisma } from "../lib/prisma.js";
import { lbKey, poolKey } from "../lib/week.js";
import {
  CURRENT_WEEK_KEY,
  getActiveWeekId,
  nextWeekId,
  setActiveWeekId,
} from "../lib/current-week.js";
import { parseZrevrange } from "./leaderboard.service.js";
import { calculateRewards } from "./reward.service.js";
import { publishLeaderboardEvent } from "../lib/events.js";

export interface DistributionResult {
  status: "distributed" | "skipped";
  week: string;
  nextWeek?: string;
  rewardCount?: number;
}

interface SnapshotDoc {
  week: string;
  top: { playerId: string; score: number; rank: number }[];
  poolKurus: string; // kuruş — BigInt güvenliği için string (D13; herhangi bir havuz boyutunda tam)
  snapshotAt: Date;
}

export async function distributeWeek(weekOverride?: string): Promise<DistributionResult> {
  const redis = getRedis();
  const prisma = getPrisma();
  const week = weekOverride ?? (await getActiveWeekId());

  const current = await prisma.week.findUnique({ where: { id: week }, select: { status: true } });
  if (!current) throw new Error(`week not found: ${week}`);

  if (current.status === "completed") {
    // Postgres tarafı bitmiş; Redis pointer flip'i çökme yüzünden yarıda kaldıysa tamamla.
    if ((await redis.get(CURRENT_WEEK_KEY)) === week) {
      const nextId = nextWeekId(week);
      await setActiveWeekId(nextId);
      await redis.del(lbKey(week), poolKey(week));
    }
    return { status: "skipped", week };
  }

  if (current.status === "active") {
    const claimed = await prisma.week.updateMany({
      where: { id: week, status: "active" },
      data: { status: "distributing" },
    });
    if (claimed.count === 0) return { status: "skipped", week }; // başka worker kazandı
  }
  // status === "distributing" → yeni claim ya da kaldığı yerden devam (retry)

  // 2. Fetch — biten haftanın top100 + havuzu
  const flat = await redis.zrevrange(lbKey(week), 0, 99, "WITHSCORES");
  const freshTop = parseZrevrange(flat, 0);
  // Havuzu Redis string'inden doğrudan BigInt'e al → number'a indirip hassasiyet kaybetmeyiz.
  const freshPoolKurus = BigInt((await redis.get(poolKey(week))) ?? "0");

  // 3. Snapshot-first — sunucu burada çökse bile sıralama Mongo'da güvende.
  // Retry'da $setOnInsert no-op kalır; hesaplama HER ZAMAN ilk snapshot'tan yapılır.
  const db = await getMongo();
  const snapshots = db.collection<SnapshotDoc>("weekly_snapshots");
  await snapshots.updateOne(
    { week },
    {
      $setOnInsert: {
        week,
        top: freshTop,
        poolKurus: freshPoolKurus.toString(),
        snapshotAt: new Date(),
      },
    },
    { upsert: true },
  );
  const snapshot = await snapshots.findOne({ week });
  if (!snapshot) throw new Error(`snapshot missing after upsert for week ${week}`);
  const { top } = snapshot;
  const poolKurus = BigInt(snapshot.poolKurus);

  // 4. Calculate — saf fonksiyon (Görev B, TDD)
  const rewards = calculateRewards(
    top.map((e) => ({ playerId: e.playerId, rank: e.rank })),
    poolKurus,
  );

  // 5+6. Distribute + Finalize — tek atomik transaction (idempotency'nin çekirdeği)
  const nextId = nextWeekId(week);
  await prisma.$transaction(async (tx) => {
    const inserted = await tx.rewardDistribution.createMany({
      data: rewards.map((r) => ({
        weekId: week,
        playerId: r.playerId,
        rank: r.rank,
        amount: r.amount,
      })),
      skipDuplicates: true,
    });

    if (inserted.count > 0) {
      for (const r of rewards) {
        if (r.amount === 0n) continue;
        await tx.wallet.upsert({
          where: { playerId: r.playerId },
          create: { playerId: r.playerId, balance: r.amount },
          update: { balance: { increment: r.amount } },
        });
      }
    }

    await tx.week.update({
      where: { id: week },
      data: { status: "completed", poolTotal: poolKurus, distributedAt: new Date() },
    });
    await tx.week.upsert({
      where: { id: nextId },
      create: { id: nextId, status: "active", startedAt: new Date() },
      update: {},
    });
  });

  // Redis temizliği — idempotent (SET tekrarlanabilir, DEL eksik anahtarda no-op)
  await setActiveWeekId(nextId);
  await redis.del(lbKey(week), poolKey(week));

  // Dağıtım bitti: client'lar ödül modalını/yeni boş tabloyu anında görsün.
  publishLeaderboardEvent({ type: "week:distributed", week, nextWeek: nextId, ts: Date.now() });

  return { status: "distributed", week, nextWeek: nextId, rewardCount: rewards.length };
}
