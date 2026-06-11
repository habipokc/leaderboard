import { getRedis } from "../lib/redis.js";
import { getPrisma } from "../lib/prisma.js";
import { getActiveWeekId } from "../lib/current-week.js";
import { poolKey } from "../lib/week.js";

const WEEK_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export interface PoolStatus {
  week: string;
  poolKurus: string; // BigInt güvenliği için string (D13)
  endsAt: string; // ISO
  remainingSeconds: number;
}

export async function getCurrentPool(): Promise<PoolStatus> {
  const week = await getActiveWeekId();
  const [value, weekRow] = await Promise.all([
    getRedis().get(poolKey(week)),
    getPrisma().week.findUnique({ where: { id: week }, select: { startedAt: true } }),
  ]);
  const startedAt = weekRow?.startedAt ?? new Date();
  const endsAt = new Date(startedAt.getTime() + WEEK_DURATION_MS);
  return {
    week,
    poolKurus: value ?? "0",
    endsAt: endsAt.toISOString(),
    remainingSeconds: Math.max(0, Math.floor((endsAt.getTime() - Date.now()) / 1000)),
  };
}
