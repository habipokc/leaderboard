import "dotenv/config";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { monotonicFactory } from "ulid";
import { getRedis } from "../src/lib/redis.js";
import { getMongo, closeMongo } from "../src/lib/mongo.js";
import { lbKey, poolKey, weekId } from "../src/lib/week.js";

const SEED_PLAYERS = Number(process.env.SEED_PLAYERS ?? 100_000);
const CHUNK = 5_000;

// Düz ulid() aynı milisaniyede üretilen id'lerde sıra garantisi vermez;
// monotonicFactory süreç içinde kesin artan ULID üretir → tie-break kuralı
// ("eşit skorda hesabı eski olan üstte", plan 4.1) seed verisinde de geçerli olur.
const ulid = monotonicFactory();

async function main() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });
  const redis = getRedis();
  const week = weekId();

  console.log(`Seeding ${SEED_PLAYERS} players for week ${week}...`);
  const started = Date.now();

  // Temiz başlangıç — yalnızca bu sistemin verileri silinir
  await prisma.rewardDistribution.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.player.deleteMany();
  await redis.del(lbKey(week), poolKey(week));

  await prisma.week.upsert({
    where: { id: week },
    update: {},
    create: { id: week, status: "active" },
  });

  await getMongo(); // bağlantıyı ve index'leri garantiler

  let poolKurus = 0n;

  for (let done = 0; done < SEED_PLAYERS; done += CHUNK) {
    const n = Math.min(CHUNK, SEED_PLAYERS - done);

    const rows = Array.from({ length: n }, (_, i) => {
      const score = faker.number.int({ min: 0, max: 1_000_000 }); // haftalık kazanç (coin)
      return {
        id: ulid(),
        username: `${faker.internet.username().slice(0, 24)}_${done + i}`, // suffix → unique garantisi
        country: faker.location.countryCode("alpha-2"),
        avatarSeed: faker.string.alphanumeric(10),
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
      data: rows.map((r) => ({ playerId: r.id, balance: BigInt(r.score) * 100n })), // coin → kuruş
    });

    const pipeline = redis.pipeline();
    for (const r of rows) {
      pipeline.zadd(lbKey(week), r.score, r.id);
      poolKurus += BigInt(r.score) * 2n; // %2 havuz katkısı, kuruş cinsinden tam sayı (D13)
    }
    // ioredis pipeline'ı komut bazında hata döndürür, promise reject etmez —
    // sessizce eksik üye yazılmasın diye sonuçlar taranır.
    const results = await pipeline.exec();
    const failed = results?.find(([err]) => err !== null);
    if (failed) throw failed[0];

    console.log(`  ${done + n}/${SEED_PLAYERS}`);
  }

  await redis.set(poolKey(week), poolKurus.toString());

  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`Done in ${secs}s. Pool: ${poolKurus} kuruş (~${Number(poolKurus / 100n)} coin).`);

  await prisma.$disconnect();
  await closeMongo();
  await redis.quit();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
