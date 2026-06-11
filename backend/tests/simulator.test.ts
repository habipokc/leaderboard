import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getRedis } from "../src/lib/redis.js";
import { getPrisma } from "../src/lib/prisma.js";
import { lbKey, poolKey } from "../src/lib/week.js";
import {
  getSimConfig,
  resetPlayerPool,
  setSimConfig,
  simulateTick,
} from "../src/services/simulator.service.js";

const TEST_WEEK = "TEST-FAZ5-SIM";

beforeAll(async () => {
  await getPrisma().week.upsert({
    where: { id: TEST_WEEK },
    create: { id: TEST_WEEK, status: "active", startedAt: new Date() },
    update: { status: "active" },
  });
  await getRedis().set("current_week", TEST_WEEK);
  resetPlayerPool();
});

afterAll(async () => {
  const redis = getRedis();
  await redis.del(lbKey(TEST_WEEK), poolKey(TEST_WEEK), "current_week", "sim:enabled", "sim:rate");
  await getPrisma().week.deleteMany({ where: { id: TEST_WEEK } });
});

describe("traffic simulator", () => {
  it("setSimConfig persists enabled + rate, getSimConfig reads them back", async () => {
    await setSimConfig(true, 25);
    expect(await getSimConfig()).toEqual({ enabled: true, rate: 25 });
    await setSimConfig(false);
    expect((await getSimConfig()).enabled).toBe(false);
  });

  it("simulateTick drives real earns into the active week (pool + leaderboard grow)", async () => {
    const redis = getRedis();
    const done = await simulateTick(30);
    expect(done).toBeGreaterThan(0);

    const pool = Number((await redis.get(poolKey(TEST_WEEK))) ?? "0");
    expect(pool).toBeGreaterThan(0);
    const members = await redis.zcard(lbKey(TEST_WEEK));
    expect(members).toBeGreaterThan(0);
  });

  it("simulateTick with rate 0 is a no-op", async () => {
    expect(await simulateTick(0)).toBe(0);
  });
});
