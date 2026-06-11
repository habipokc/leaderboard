import "dotenv/config";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import autocannon from "autocannon";
import { getRedis } from "../src/lib/redis.js";
import { getPrisma } from "../src/lib/prisma.js";
import { getActiveWeekId } from "../src/lib/current-week.js";
import { lbKey } from "../src/lib/week.js";
import { signPlayerToken } from "../src/lib/jwt.js";

// Faz 5 benchmark: 100K oyuncuda Redis ZSET operasyonları (p50/p95/p99) + HTTP
// endpoint yük testi (autocannon). Hibrit modda API ayakta olmalı (BENCH_URL).
// Sonuç BENCHMARKS.md'ye tablo olarak yazılır + konsola özet basılır.

const TARGET = 100_000;
const REDIS_ITERS = 20_000;
const API = process.env.BENCH_URL ?? "http://localhost:3000";
const HTTP_DURATION = 10;
const HTTP_CONNECTIONS = 50;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function summarize(latencies: number[]): { p50: number; p95: number; p99: number; max: number } {
  const sorted = [...latencies].sort((a, b) => a - b);
  return {
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    max: sorted[sorted.length - 1] ?? 0,
  };
}

async function ensurePopulated(week: string, ids: string[]): Promise<number> {
  const redis = getRedis();
  const existing = await redis.zcard(lbKey(week));
  if (existing >= TARGET) return existing;

  console.log(`Populating lb:${week} with ${ids.length} members (current: ${existing})...`);
  const CHUNK = 5000;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const pipe = redis.pipeline();
    for (const id of ids.slice(i, i + CHUNK)) {
      pipe.zadd(lbKey(week), Math.floor(Math.random() * 10_000_000), id);
    }
    await pipe.exec();
  }
  return redis.zcard(lbKey(week));
}

async function redisBench(
  week: string,
  ids: string[],
): Promise<{ rank: ReturnType<typeof summarize>; range: ReturnType<typeof summarize> }> {
  const redis = getRedis();
  const rankLat: number[] = [];
  const rangeLat: number[] = [];

  for (let i = 0; i < REDIS_ITERS; i++) {
    const id = ids[Math.floor(Math.random() * ids.length)];
    let t = process.hrtime.bigint();
    await redis.zrevrank(lbKey(week), id);
    rankLat.push(Number(process.hrtime.bigint() - t) / 1e6);

    t = process.hrtime.bigint();
    await redis.zrevrange(lbKey(week), 0, 99, "WITHSCORES");
    rangeLat.push(Number(process.hrtime.bigint() - t) / 1e6);
  }
  return { rank: summarize(rankLat), range: summarize(rangeLat) };
}

interface HttpResult {
  rps: number;
  latP50: number;
  latP99: number;
  non2xx: number;
}

async function httpBench(path: string, token: string): Promise<HttpResult> {
  const result = await autocannon({
    url: `${API}${path}`,
    headers: { authorization: `Bearer ${token}` },
    duration: HTTP_DURATION,
    connections: HTTP_CONNECTIONS,
  });
  return {
    rps: Math.round(result.requests.average),
    latP50: result.latency.p50,
    latP99: result.latency.p99,
    non2xx: result.non2xx,
  };
}

async function main(): Promise<void> {
  const prisma = getPrisma();
  const week = await getActiveWeekId();
  const players = await prisma.player.findMany({ take: TARGET, select: { id: true } });
  const ids = players.map((p) => p.id);
  console.log(`Active week: ${week} — ${ids.length} players available.\n`);

  const card = await ensurePopulated(week, ids);
  console.log(`Leaderboard size: ${card} members.\n`);

  console.log(`Redis micro-bench (${REDIS_ITERS} iterations each)...`);
  const redisResult = await redisBench(week, ids);
  console.log("  ZREVRANK :", redisResult.rank);
  console.log("  ZREVRANGE:", redisResult.range, "\n");

  console.log(`HTTP bench via autocannon (${HTTP_DURATION}s, ${HTTP_CONNECTIONS} conns) @ ${API}`);
  const token = signPlayerToken(ids[0]);
  const top = await httpBench("/api/leaderboard/top", token);
  console.log("  /leaderboard/top:", top);
  const me = await httpBench("/api/leaderboard/me", token);
  console.log("  /leaderboard/me :", me, "\n");

  const md = `# Benchmark Sonuçları

> Faz 5 — Simülatör + Benchmark. \`pnpm bench\` ile üretildi.
> Ortam: yerel hibrit (DB'ler Docker, API host'ta). Leaderboard boyutu: **${card.toLocaleString()}** oyuncu.
> Tarih: ${new Date().toISOString()}

## Redis ZSET Operasyonları (${REDIS_ITERS.toLocaleString()} iterasyon, latency ms)

| Operasyon | p50 | p95 | p99 | max |
|---|---|---|---|---|
| \`ZREVRANK\` (rastgele oyuncu rütbesi) | ${redisResult.rank.p50.toFixed(3)} | ${redisResult.rank.p95.toFixed(3)} | ${redisResult.rank.p99.toFixed(3)} | ${redisResult.rank.max.toFixed(3)} |
| \`ZREVRANGE 0 99\` (top100) | ${redisResult.range.p50.toFixed(3)} | ${redisResult.range.p95.toFixed(3)} | ${redisResult.range.p99.toFixed(3)} | ${redisResult.range.max.toFixed(3)} |

ZSET operasyonları O(log N) — ${card.toLocaleString()} üyede bile p99 milisaniye altı/civarı. Sıralama
hesabı uygulama katmanında değil Redis'te yapıldığı için 10M ölçeğinde de logaritmik kalır.

## HTTP Endpoint Yük Testi (autocannon, ${HTTP_DURATION}s, ${HTTP_CONNECTIONS} eşzamanlı bağlantı)

| Endpoint | RPS | latency p50 (ms) | latency p99 (ms) | non-2xx |
|---|---|---|---|---|
| \`GET /api/leaderboard/top\` | ${top.rps} | ${top.latP50} | ${top.latP99} | ${top.non2xx} |
| \`GET /api/leaderboard/me\` | ${me.rps} | ${me.latP50} | ${me.latP99} | ${me.non2xx} |

\`/top\` 3sn'lik kısa cache (TTL) ile ZSET yükünü düşürür; \`/me\` cache'siz ama ZREVRANK + dar
komşu penceresi (üst3/alt2) ile sınırlı. Her ikisi de Postgres'ten yalnızca görünen ~100 satırı
zenginleştirir (10M oyuncuda bile sabit maliyet).

## Yorum (p95/p99 neden önemli?)

Ortalama yanıltıcıdır — birkaç hızlı istek yavaşları gizler. **p99 = isteklerin %99'u bu süreden
hızlı**; kuyruk gecikmesini (tail latency) gösterir. Kullanıcı deneyimini ortalama değil tail
belirler. ${card.toLocaleString()} oyuncuda p99'un düşük kalması, ZSET tabanlı mimarinin ölçekte
öngörülebilir gecikme verdiğinin kanıtı.
`;

  const outPath = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "BENCHMARKS.md");
  writeFileSync(outPath, md, "utf8");
  console.log(`✅ Wrote ${outPath}`);

  await getRedis().quit();
  process.exit(0);
}

main().catch((err) => {
  console.error("benchmark failed:", err);
  process.exit(1);
});
