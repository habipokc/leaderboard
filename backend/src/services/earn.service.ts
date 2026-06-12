import { getRedis } from "../lib/redis.js";
import { getMongo } from "../lib/mongo.js";
import { getPrisma } from "../lib/prisma.js";
import { lbKey, poolKey } from "../lib/week.js";
import { getActiveWeekId } from "../lib/current-week.js";
import { publishLeaderboardEvent } from "../lib/events.js";

export class PlayerNotFoundError extends Error {}

export interface EarnResult {
  playerId: string;
  amount: number;
  poolContribution: number; // kuruş
  newScore: number;
  week: string;
}

export async function earn(playerId: string, amount: number): Promise<EarnResult> {
  const player = await getPrisma().player.findUnique({
    where: { id: playerId },
    select: { id: true },
  });
  if (!player) throw new PlayerNotFoundError(playerId);

  const week = await getActiveWeekId();
  const poolContribution = amount * 2; // %2'nin kuruş karşılığı (D13)

  const results = await getRedis()
    .multi()
    .zincrby(lbKey(week), amount, playerId)
    .incrby(poolKey(week), poolContribution)
    .exec();

  // MULTI burada "araya başka istemci giremez" garantisi verir, rollback DEĞİL:
  // EXEC çalıştıysa kuyruktaki tüm komutlar koşar; tekil komut hatası aşağıda
  // yakalanıp 500 olarak yüzeye çıkar (iki anahtar da bu kod yolunun sahip olduğu
  // integer sayaçlar olduğundan pratikte tek risk bağlantı kopmasıdır).
  if (!results) throw new Error("redis multi aborted");
  const failed = results.find(([err]) => err !== null);
  if (failed) throw failed[0];
  const newScore = Number(results[0][1]);

  // Yüksek hacimli log — cevabı bloklamasın diye fire-and-forget (plan 5: async Mongo log)
  void getMongo()
    .then((db) =>
      db
        .collection("earn_events")
        .insertOne({ playerId, amount, poolContribution, week, ts: new Date() }),
    )
    .catch((err) => console.error("earn_events log failed:", err));

  // Canlı leaderboard sinyali — bağlı tüm client'lar <1sn içinde tazelenir (polling fallback).
  publishLeaderboardEvent({ type: "leaderboard:update", week, ts: Date.now() });

  return { playerId, amount, poolContribution, newScore, week };
}
