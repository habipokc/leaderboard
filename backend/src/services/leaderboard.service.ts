import { getRedis } from "../lib/redis.js";
import { getPrisma } from "../lib/prisma.js";
import { lbKey, weekId } from "../lib/week.js";
import { neighborWindow } from "../lib/rank-window.js";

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

const cacheKey = (week: string): string => `cache:top100:${week}`;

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

function parseZrevrange(
  flat: string[],
  startRank0: number,
): { playerId: string; score: number; rank: number }[] {
  const out: { playerId: string; score: number; rank: number }[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    out.push({ playerId: flat[i], score: Number(flat[i + 1]), rank: startRank0 + i / 2 + 1 });
  }
  return out;
}

export async function getTop100(week: string = weekId()): Promise<LeaderboardRow[]> {
  const redis = getRedis();
  const cached = await redis.get(cacheKey(week));
  if (cached) return JSON.parse(cached) as LeaderboardRow[];

  const flat = await redis.zrevrange(lbKey(week), 0, 99, "WITHSCORES");
  const rows = await enrich(parseZrevrange(flat, 0));

  await redis.set(cacheKey(week), JSON.stringify(rows), "EX", TOP100_CACHE_TTL_SECONDS);
  return rows;
}

export async function getMe(playerId: string, week: string = weekId()): Promise<MeResult> {
  const redis = getRedis();
  const [rank0, scoreRaw] = await Promise.all([
    redis.zrevrank(lbKey(week), playerId),
    redis.zscore(lbKey(week), playerId),
  ]);

  if (rank0 === null) return { inTop100: false, rank: null, score: 0, window: [] };

  const score = Number(scoreRaw);
  if (rank0 <= 99) return { inTop100: true, rank: rank0 + 1, score, window: [] };

  const total = await redis.zcard(lbKey(week));
  const { start, end } = neighborWindow(rank0, total);
  const flat = await redis.zrevrange(lbKey(week), start, end, "WITHSCORES");
  const window = (await enrich(parseZrevrange(flat, start))).map((row) => ({
    ...row,
    isMe: row.playerId === playerId,
  }));

  return { inTop100: false, rank: rank0 + 1, score, window };
}
