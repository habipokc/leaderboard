import { getRedis } from "../lib/redis.js";
import { poolKey, weekEndUtc, weekId } from "../lib/week.js";

export interface PoolStatus {
  week: string;
  poolKurus: string; // BigInt güvenliği için string (D13)
  endsAt: string; // ISO
  remainingSeconds: number;
}

export async function getCurrentPool(): Promise<PoolStatus> {
  const week = weekId();
  const value = (await getRedis().get(poolKey(week))) ?? "0";
  const endsAt = weekEndUtc();
  return {
    week,
    poolKurus: value,
    endsAt: endsAt.toISOString(),
    remainingSeconds: Math.max(0, Math.floor((endsAt.getTime() - Date.now()) / 1000)),
  };
}
