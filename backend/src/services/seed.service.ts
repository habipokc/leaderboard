import { monotonicFactory } from "ulid";
import { getPrisma } from "../lib/prisma.js";
import { getRedis } from "../lib/redis.js";
import { lbKey, poolKey, weekId } from "../lib/week.js";
import { CURRENT_WEEK_KEY } from "../lib/current-week.js";
import { getMongo } from "../lib/mongo.js";
import { setSimConfig } from "./simulator.service.js";

// Tam durum sıfırlama + seed: oyuncu/wallet/reward/hafta tablolarını ve leaderboard
// Redis anahtarlarını temizler, takvim haftasını (weekId) aktif kurar ve N oyuncu seed'ler.
// Son `unranked` oyuncu (en yeni kayıtlar) bilerek SKORSUZ bırakılır → "Skorsuz" demo
// profili çalışır ve o oyuncuyla kazanmaya başlayınca en dipten (~99k) yükseliş görülür.
const COUNTRIES = [
  "TR",
  "US",
  "DE",
  "FR",
  "GB",
  "ES",
  "IT",
  "NL",
  "BR",
  "JP",
  "KR",
  "IN",
  "RU",
  "CA",
  "AU",
  "SE",
  "PL",
  "MX",
  "AR",
  "NG",
];
const CHUNK = 5_000;
const ulid = monotonicFactory();

export interface SeedResult {
  players: number;
  unranked: number;
  week: string;
  poolKurus: string;
}

export async function seedDatabase(
  opts: { players?: number; unranked?: number } = {},
): Promise<SeedResult> {
  const players = opts.players ?? 100_000;
  const unranked = Math.min(opts.unranked ?? 1_000, players);
  const rankedCount = players - unranked;
  const prisma = getPrisma();
  const redis = getRedis();
  const week = weekId();

  // Simülatörü durdur ve her şeyi temizle (tam sıfırlama)
  await setSimConfig(false);
  await prisma.rewardDistribution.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.player.deleteMany();
  await prisma.week.deleteMany();

  const staleKeys = [
    ...(await redis.keys("lb:*")),
    ...(await redis.keys("pool:*")),
    ...(await redis.keys("cache:top100:*")),
    CURRENT_WEEK_KEY,
  ];
  if (staleKeys.length > 0) await redis.del(...staleKeys);

  // Mongo: bayat snapshot/log temizliği. Snapshot-first idempotency aynı hafta-id için var
  // olan snapshot'ı yeniden kullandığından, sıfırlamazsak eski (silinmiş) oyuncular dağıtımda
  // FK ihlaline yol açar. Bu yüzden haftalık snapshot + earn/alert logları da sıfırlanır.
  const mongo = await getMongo();
  await Promise.all([
    mongo.collection("weekly_snapshots").deleteMany({}),
    mongo.collection("earn_events").deleteMany({}),
    mongo.collection("ops_alerts").deleteMany({}),
  ]);

  await prisma.week.create({ data: { id: week, status: "active" } });

  let poolKurus = 0n;

  const seedRange = async (from: number, to: number, ranked: boolean): Promise<void> => {
    for (let created = from; created < to; created += CHUNK) {
      const n = Math.min(CHUNK, to - created);
      const rows = Array.from({ length: n }, (_, i) => {
        const idx = created + i;
        const score = ranked ? Math.floor(Math.random() * 1_000_001) : 0;
        return {
          id: ulid(),
          username: `Player_${idx}`,
          country: COUNTRIES[idx % COUNTRIES.length],
          avatarSeed: Math.random().toString(36).slice(2, 12),
          score,
        };
      });

      await prisma.player.createMany({
        data: rows.map((r) => ({
          id: r.id,
          username: r.username,
          country: r.country,
          avatarSeed: r.avatarSeed,
        })),
      });
      await prisma.wallet.createMany({
        data: rows.map((r) => ({ playerId: r.id, balance: BigInt(r.score) * 100n })),
      });

      if (!ranked) continue; // skorsuz: ZSET'e eklenmez → zscore null
      const pipeline = redis.pipeline();
      for (const r of rows) {
        pipeline.zadd(lbKey(week), r.score, r.id);
        poolKurus += BigInt(r.score) * 2n; // %2 havuz katkısı, kuruş (D13)
      }
      const results = await pipeline.exec();
      const failed = results?.find(([err]) => err !== null);
      if (failed) throw failed[0];
    }
  };

  // Önce skorlular (ZSET + havuz), SONRA skorsuzlar — skorsuzlar en son eklendiği için
  // kesinlikle en yeni createdAt'e sahip olur; demo "Skorsuz" profili (en yeni 50) onları bulur.
  await seedRange(0, rankedCount, true);
  await seedRange(rankedCount, players, false);

  await redis.set(poolKey(week), poolKurus.toString());
  return { players, unranked, week, poolKurus: poolKurus.toString() };
}
