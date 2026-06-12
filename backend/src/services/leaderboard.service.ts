import { getRedis } from "../lib/redis.js";
import { getPrisma } from "../lib/prisma.js";
import { lbKey } from "../lib/week.js";
import { neighborWindow } from "../lib/rank-window.js";
import { getActiveWeekId } from "../lib/current-week.js";

const TOP100_CACHE_TTL_SECONDS = 3; // 2M DAU'da ZSET yükünü düşüren kısa cache (plan 4.1)

export interface LeaderboardRow {
  rank: number;
  playerId: string;
  username: string;
  country: string;
  score: number;
  isMe?: boolean;
}

export interface MeResult {
  inTop100: boolean;
  rank: number | null; // skoru olmayan oyuncu: null
  score: number;
  window: LeaderboardRow[]; // top 100 içindeyse boş — client top listesinde işaretler
}

// Aynı haftanın diğer anahtarlarıyla aynı slot: hash-tag `{week}` (lb/pool ile hizalı).
const cacheKey = (week: string): string => `cache:top100:{${week}}`;

async function enrich(
  entries: { playerId: string; score: number; rank: number }[],
): Promise<LeaderboardRow[]> {
  const players = await getPrisma().player.findMany({
    where: { id: { in: entries.map((e) => e.playerId) } },
    select: { id: true, username: true, country: true },
  });
  const byId = new Map(players.map((p) => [p.id, p]));
  return entries.map((e) => ({
    rank: e.rank,
    playerId: e.playerId,
    username: byId.get(e.playerId)?.username ?? "unknown",
    country: byId.get(e.playerId)?.country ?? "??",
    score: e.score,
  }));
}

export function parseZrevrange(
  flat: string[],
  startRank0: number,
): { playerId: string; score: number; rank: number }[] {
  const out: { playerId: string; score: number; rank: number }[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    out.push({ playerId: flat[i], score: Number(flat[i + 1]), rank: startRank0 + i / 2 + 1 });
  }
  return out;
}

export async function getTop100(week?: string): Promise<LeaderboardRow[]> {
  const w = week ?? (await getActiveWeekId());
  const redis = getRedis();
  const cached = await redis.get(cacheKey(w));
  if (cached) return JSON.parse(cached) as LeaderboardRow[];

  const flat = await redis.zrevrange(lbKey(w), 0, 99, "WITHSCORES");
  const rows = await enrich(parseZrevrange(flat, 0));

  await redis.set(cacheKey(w), JSON.stringify(rows), "EX", TOP100_CACHE_TTL_SECONDS);
  return rows;
}

export async function getMe(playerId: string, week?: string): Promise<MeResult> {
  const w = week ?? (await getActiveWeekId());
  const redis = getRedis();
  const [rank0, scoreRaw] = await Promise.all([
    redis.zrevrank(lbKey(w), playerId),
    redis.zscore(lbKey(w), playerId),
  ]);

  if (rank0 === null) return { inTop100: false, rank: null, score: 0, window: [] };

  const score = Number(scoreRaw);
  if (rank0 <= 99) return { inTop100: true, rank: rank0 + 1, score, window: [] };

  const total = await redis.zcard(lbKey(w));
  const { start, end } = neighborWindow(rank0, total);
  const flat = await redis.zrevrange(lbKey(w), start, end, "WITHSCORES");
  const window = (await enrich(parseZrevrange(flat, start))).map((row) => ({
    ...row,
    isMe: row.playerId === playerId,
  }));

  return { inTop100: false, rank: rank0 + 1, score, window };
}

export interface WinnerRow {
  rank: number;
  playerId: string;
  username: string;
  country: string;
  amount: string; // kuruş, BigInt güvenliği için string (D13)
}

export interface LastRewards {
  week: string;
  poolKurus: string;
  distributedAt: string;
  winners: WinnerRow[];
}

// En son tamamlanmış haftanın ödül dağıtımı — "geçen haftanın kazananları" modali için.
export async function getLastRewards(limit = 100): Promise<LastRewards | null> {
  const prisma = getPrisma();
  const week = await prisma.week.findFirst({
    where: { status: "completed" },
    orderBy: { distributedAt: "desc" },
  });
  if (!week || !week.distributedAt) return null;

  const rewards = await prisma.rewardDistribution.findMany({
    where: { weekId: week.id },
    orderBy: { rank: "asc" },
    take: limit,
  });
  const players = await prisma.player.findMany({
    where: { id: { in: rewards.map((r) => r.playerId) } },
    select: { id: true, username: true, country: true },
  });
  const byId = new Map(players.map((p) => [p.id, p]));

  return {
    week: week.id,
    poolKurus: week.poolTotal.toString(),
    distributedAt: week.distributedAt.toISOString(),
    winners: rewards.map((r) => ({
      rank: r.rank,
      playerId: r.playerId,
      username: byId.get(r.playerId)?.username ?? "unknown",
      country: byId.get(r.playerId)?.country ?? "??",
      amount: r.amount.toString(),
    })),
  };
}
