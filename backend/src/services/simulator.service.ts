import { getRedis } from "../lib/redis.js";
import { getPrisma } from "../lib/prisma.js";
import { earn } from "./earn.service.js";

// Decoupled kontrol: admin API bu flag'leri yazar, worker okur (current_week pointer deseni).
export const SIM_ENABLED_KEY = "sim:enabled";
export const SIM_RATE_KEY = "sim:rate";

export const DEFAULT_SIM_RATE = Number(process.env.SIM_EVENTS_PER_SEC ?? "50");

export interface SimConfig {
  enabled: boolean;
  rate: number; // saniyede earn sayısı
}

export async function getSimConfig(): Promise<SimConfig> {
  const redis = getRedis();
  const [enabled, rate] = await Promise.all([
    redis.get(SIM_ENABLED_KEY),
    redis.get(SIM_RATE_KEY),
  ]);
  return { enabled: enabled === "1", rate: Number(rate ?? DEFAULT_SIM_RATE) };
}

export async function setSimConfig(enabled: boolean, rate?: number): Promise<SimConfig> {
  const redis = getRedis();
  const effectiveRate = rate ?? DEFAULT_SIM_RATE;
  await redis.mset(SIM_ENABLED_KEY, enabled ? "1" : "0", SIM_RATE_KEY, String(effectiveRate));
  return { enabled, rate: effectiveRate };
}

// Oyuncu havuzu lazy-cache: her tick'te Postgres'e gitmemek için ilk çağrıda örnek çekilir.
let playerPool: string[] | undefined;

async function getPlayerPool(): Promise<string[]> {
  if (!playerPool) {
    const players = await getPrisma().player.findMany({ take: 5000, select: { id: true } });
    playerPool = players.map((p) => p.id);
  }
  return playerPool;
}

function randomAmount(): number {
  return 10 + Math.floor(Math.random() * 991); // 10..1000 (earn ile aynı aralık)
}

// rate kadar rastgele oyuncuyu earn() gerçek kod yolundan geçirir (best-effort).
// Tek bir earn hatası tüm tick'i düşürmesin diye her biri ayrı yutulur.
export async function simulateTick(rate: number): Promise<number> {
  if (rate <= 0) return 0;
  const pool = await getPlayerPool();
  if (pool.length === 0) return 0;

  const results = await Promise.allSettled(
    Array.from({ length: rate }, () => {
      const id = pool[Math.floor(Math.random() * pool.length)];
      return earn(id, randomAmount());
    }),
  );
  return results.filter((r) => r.status === "fulfilled").length;
}

// Test izolasyonu için cache sıfırlama.
export function resetPlayerPool(): void {
  playerPool = undefined;
}
