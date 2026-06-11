import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { getRedis } from "../src/lib/redis.js";
import { getPrisma } from "../src/lib/prisma.js";
import { closeMongo, getMongo } from "../src/lib/mongo.js";
import { lbKey, poolKey } from "../src/lib/week.js";
import { getDistributionConnection, getDistributionQueue } from "../src/lib/queue.js";
import { distributeWeek } from "../src/services/distribution.service.js";

// Görev E canlı doğrulaması: BullMQ admin->queue->worker->distributeWeek zincirini
// VE tekrarlanabilirliği (Approach A: -2, -3 ardışık döngüler) izole bir demo
// haftası üzerinde uçtan uca kanıtlar. Seed'lenmiş gerçek haftaya dokunmaz.

const W1 = "VERIFY-FAZ4";
const W2 = "VERIFY-FAZ4-2";
const W3 = "VERIFY-FAZ4-3";
const POOL = 1_000_000;

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

async function seedWeek(week: string, playerIds: string[]): Promise<void> {
  const redis = getRedis();
  const multi = redis.multi();
  playerIds.forEach((id, i) => multi.zadd(lbKey(week), 5000 - i * 10, id));
  multi.set(poolKey(week), String(POOL));
  await multi.exec();
  await getPrisma().week.upsert({
    where: { id: week },
    create: { id: week, status: "active", startedAt: new Date() },
    update: { status: "active" },
  });
  await redis.set("current_week", week);
}

async function waitForJob(jobId: string, worker: Worker): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`job ${jobId} timed out`)), 15_000);
    worker.on("completed", (job: Job) => {
      if (job.id === jobId) {
        clearTimeout(timer);
        resolve();
      }
    });
    worker.on("failed", (job, err) => {
      if (job?.id === jobId) {
        clearTimeout(timer);
        reject(err);
      }
    });
  });
}

async function main(): Promise<void> {
  const prisma = getPrisma();
  const redis = getRedis();
  const players = await prisma.player.findMany({ take: 10, select: { id: true } });
  const playerIds = players.map((p) => p.id);
  console.log(`Using ${playerIds.length} real seeded players.\n`);

  // Temiz başlangıç (önceki başarısız çalışmaların kalıntısı varsa)
  await prisma.rewardDistribution.deleteMany({ where: { weekId: { in: [W1, W2, W3] } } });
  await prisma.week.deleteMany({ where: { id: { in: [W1, W2, W3] } } });

  await seedWeek(W1, playerIds);

  // Worker'ı API'den ayrı bir süreç gibi başlat (in-process, aynı kod yolu)
  const worker = new Worker(
    "distribution",
    async () => {
      const result = await distributeWeek();
      console.log("  [worker] job result:", result);
      return result;
    },
    { connection: getDistributionConnection() },
  );
  await worker.waitUntilReady();

  // --- 1. DÖNGÜ: /admin/end-week -> kuyruk -> worker ---
  console.log("Cycle 1: enqueue end-week job (simulates POST /api/admin/end-week)");
  const job1 = await getDistributionQueue().add("end-week", {}, { jobId: "verify-1" });
  await waitForJob(job1.id!, worker);

  const rewards1 = await prisma.rewardDistribution.findMany({ where: { weekId: W1 } });
  assert(rewards1.length === playerIds.length, `W1 has ${playerIds.length} reward rows`);
  const total1 = rewards1.reduce((s, r) => s + Number(r.amount), 0);
  assert(total1 === POOL, `W1 reward total === pool (${POOL})`);
  const w1row = await prisma.week.findUniqueOrThrow({ where: { id: W1 } });
  assert(w1row.status === "completed", "W1 status === completed");
  const w2row = await prisma.week.findUnique({ where: { id: W2 } });
  assert(w2row?.status === "active", "W2 (-2) opened as active");
  assert((await redis.get("current_week")) === W2, "current_week pointer flipped to W2");
  assert((await redis.exists(lbKey(W1))) === 0, "W1 redis leaderboard key cleaned up");

  // --- 2. DÖNGÜ: tekrarlanabilirlik kanıtı (-3 haftası) ---
  console.log("\nCycle 2: enqueue again -> proves repeatable cycles (Approach A)");
  // İkinci döngü için W2'ye veri ver (gerçek demoda earn() doldururdu)
  const multi = redis.multi();
  playerIds.forEach((id, i) => multi.zadd(lbKey(W2), 3000 - i * 10, id));
  multi.set(poolKey(W2), String(POOL));
  await multi.exec();

  const job2 = await getDistributionQueue().add("end-week", {}, { jobId: "verify-2" });
  await waitForJob(job2.id!, worker);

  const w2after = await prisma.week.findUniqueOrThrow({ where: { id: W2 } });
  assert(w2after.status === "completed", "W2 status === completed after cycle 2");
  const w3row = await prisma.week.findUnique({ where: { id: W3 } });
  assert(w3row?.status === "active", "W3 (-3) opened as active — repeatable cycle works");
  assert((await redis.get("current_week")) === W3, "current_week pointer flipped to W3");

  console.log(
    "\n✅ FAZ4 end-to-end verification PASSED (queue -> worker -> distribute, x2 cycles)",
  );

  // Temizlik
  await worker.close();
  await prisma.rewardDistribution.deleteMany({ where: { weekId: { in: [W1, W2, W3] } } });
  await prisma.wallet.updateMany({ where: { playerId: { in: playerIds } }, data: { balance: 0 } });
  await prisma.week.deleteMany({ where: { id: { in: [W1, W2, W3] } } });
  const db = await getMongo();
  await db.collection("weekly_snapshots").deleteMany({ week: { $in: [W1, W2, W3] } });
  await redis.del(
    lbKey(W1),
    poolKey(W1),
    lbKey(W2),
    poolKey(W2),
    lbKey(W3),
    poolKey(W3),
    "current_week",
  );
  // Repeatable scheduler kalıntısını da temizle
  await getDistributionQueue().obliterate({ force: true });
  await closeMongo();
  await redis.quit();
  console.log("Cleanup done.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\n❌ VERIFICATION FAILED:", err);
    process.exit(1);
  });
