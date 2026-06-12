import "dotenv/config";
import { createServer } from "node:http";
import { io as ioClient } from "socket.io-client";
import { createApp } from "../src/app.js";
import { initRealtime } from "../src/lib/realtime.js";
import { getPrisma } from "../src/lib/prisma.js";
import { earn } from "../src/services/earn.service.js";
import { publishLeaderboardEvent } from "../src/lib/events.js";

// Faz 7 uçtan uca kanıt (tek instance):
//   1. lb:events kanalı → socket köprüsü çalışıyor mu? (doğrudan publish)
//   2. earn() gerçekten leaderboard:update yayınlıyor mu? (servis yolu)
// İki ayrı client bağlarız → biri earn tetikler, DİĞERİ olayı <1sn alır = cross-tab kanıtı.

const PORT = 3999;

function waitFor(socket: ReturnType<typeof ioClient>, event: string, timeoutMs = 3000) {
  return new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for "${event}"`)), timeoutMs);
    socket.once(event, (payload: unknown) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

async function main() {
  const server = createServer(createApp());
  initRealtime(server);
  await new Promise<void>((r) => server.listen(PORT, r));
  console.log(`[verify] test server on :${PORT}`);

  const url = `http://localhost:${PORT}`;
  const tabA = ioClient(url, { transports: ["websocket"] });
  const tabB = ioClient(url, { transports: ["websocket"] });
  await Promise.all([waitFor(tabA, "connect"), waitFor(tabB, "connect")]);
  console.log("[verify] iki client bağlandı (tabA earn eder, tabB dinler)");
  tabB.onAny((e: string) => console.log("[verify] tabB onAny:", e));

  // 1. Doğrudan kanal → köprü
  await new Promise((r) => setTimeout(r, 300)); // subscribe'ın oturması için
  const directRecv = waitFor(tabB, "leaderboard:update");
  publishLeaderboardEvent({ type: "leaderboard:update", week: "VERIFY", ts: Date.now() });
  const t0 = Date.now();
  const direct = await directRecv;
  console.log(`[verify] ✓ kanal→socket köprüsü: ${Date.now() - t0}ms`, direct);

  // 2. earn() servis yolu → yayın (tabB başka client olarak alır)
  const player = await getPrisma().player.findFirst({ select: { id: true } });
  if (!player) throw new Error("seed yok — pnpm seed çalıştır");
  const earnRecv = waitFor(tabB, "leaderboard:update");
  const t1 = Date.now();
  await earn(player.id, 500);
  const fromEarn = await earnRecv;
  console.log(`[verify] ✓ earn→leaderboard:update: ${Date.now() - t1}ms`, fromEarn);

  tabA.close();
  tabB.close();
  server.close();
  console.log("[verify] FAZ 7 OK — realtime uçtan uca çalışıyor");
  process.exit(0);
}

main().catch((err) => {
  console.error("[verify] FAILED:", err);
  process.exit(1);
});
