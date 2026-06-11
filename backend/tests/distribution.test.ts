import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getRedis } from "../src/lib/redis.js";
import { getPrisma } from "../src/lib/prisma.js";
import { closeMongo, getMongo } from "../src/lib/mongo.js";
import { lbKey, poolKey } from "../src/lib/week.js";
import { distributeWeek } from "../src/services/distribution.service.js";

const TEST_WEEK = "TEST-FAZ4-W1";
const NEXT_WEEK = "TEST-FAZ4-W1-2";
const POOL_KURUS = 100_000;

let playerIds: string[];

beforeAll(async () => {
  const prisma = getPrisma();
  const players = await prisma.player.findMany({ take: 5, select: { id: true } });
  playerIds = players.map((p) => p.id);

  const redis = getRedis();
  const multi = redis.multi();
  playerIds.forEach((id, i) => multi.zadd(lbKey(TEST_WEEK), 1000 - i * 10, id));
  multi.set(poolKey(TEST_WEEK), String(POOL_KURUS));
  await multi.exec();

  await prisma.week.upsert({
    where: { id: TEST_WEEK },
    create: { id: TEST_WEEK, status: "active", startedAt: new Date() },
    update: { status: "active" },
  });
  await redis.set("current_week", TEST_WEEK);
});

afterAll(async () => {
  const prisma = getPrisma();
  await prisma.rewardDistribution.deleteMany({ where: { weekId: { in: [TEST_WEEK, NEXT_WEEK] } } });
  await prisma.wallet.updateMany({ where: { playerId: { in: playerIds } }, data: { balance: 0 } });
  await prisma.week.deleteMany({ where: { id: { in: [TEST_WEEK, NEXT_WEEK] } } });
  const db = await getMongo();
  await db.collection("weekly_snapshots").deleteOne({ week: TEST_WEEK });
  const redis = getRedis();
  await redis.del(lbKey(TEST_WEEK), poolKey(TEST_WEEK), lbKey(NEXT_WEEK), poolKey(NEXT_WEEK));
  await redis.del("current_week");
  await closeMongo();
});

describe("distributeWeek", () => {
  it("snapshots, distributes the pool, and opens the next week", async () => {
    const result = await distributeWeek(TEST_WEEK);
    expect(result).toEqual({
      status: "distributed",
      week: TEST_WEEK,
      nextWeek: NEXT_WEEK,
      rewardCount: playerIds.length,
    });

    const prisma = getPrisma();
    const rewards = await prisma.rewardDistribution.findMany({ where: { weekId: TEST_WEEK } });
    expect(rewards).toHaveLength(playerIds.length);
    const total = rewards.reduce((sum, r) => sum + Number(r.amount), 0);
    expect(total).toBe(POOL_KURUS);

    const week = await prisma.week.findUniqueOrThrow({ where: { id: TEST_WEEK } });
    expect(week.status).toBe("completed");
    expect(Number(week.poolTotal)).toBe(POOL_KURUS);

    const nextWeek = await prisma.week.findUnique({ where: { id: NEXT_WEEK } });
    expect(nextWeek?.status).toBe("active");

    expect(await getRedis().exists(lbKey(TEST_WEEK))).toBe(0);
    expect(await getRedis().get("current_week")).toBe(NEXT_WEEK);
  });

  it("is idempotent: re-invoking a completed week makes no additional writes", async () => {
    const prisma = getPrisma();
    const before = await prisma.rewardDistribution.findMany({ where: { weekId: TEST_WEEK } });
    const walletsBefore = await prisma.wallet.findMany({ where: { playerId: { in: playerIds } } });

    const result = await distributeWeek(TEST_WEEK);
    expect(result).toEqual({ status: "skipped", week: TEST_WEEK });

    const after = await prisma.rewardDistribution.findMany({ where: { weekId: TEST_WEEK } });
    const walletsAfter = await prisma.wallet.findMany({ where: { playerId: { in: playerIds } } });
    expect(after).toEqual(before);
    expect(walletsAfter).toEqual(walletsBefore);
  });
});
