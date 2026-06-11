import { MongoClient, type Db } from "mongodb";

let clientPromise: Promise<MongoClient> | undefined;

async function connect(): Promise<MongoClient> {
  const client = new MongoClient(process.env.MONGO_URL ?? "mongodb://localhost:27017/leaderboard");
  await client.connect();
  await ensureIndexes(client.db());
  return client;
}

export async function getMongo(): Promise<Db> {
  clientPromise ??= connect();
  return (await clientPromise).db();
}

export async function closeMongo(): Promise<void> {
  if (clientPromise) {
    const client = await clientPromise;
    await client.close();
    clientPromise = undefined;
  }
}

// plan 4.3: earn_events sorguları hafta+zaman üzerinden; weekly_snapshots hafta başına tek kayıt
async function ensureIndexes(db: Db): Promise<void> {
  await db.collection("earn_events").createIndex({ week: 1, ts: -1 });
  await db.collection("weekly_snapshots").createIndex({ week: 1 }, { unique: true });
}
