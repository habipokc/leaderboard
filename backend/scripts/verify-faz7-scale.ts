import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { io as ioClient } from "socket.io-client";

// Faz 7 çoklu-instance kanıtı (--scale api=2 mantığı, browser'sız):
// İki GERÇEK API process'i ayağa kalkar (PORT 4101/4102, aynı Redis). clientA inst1'e,
// clientB inst2'ye bağlanır. inst1 üzerinden HTTP earn yapılır → earn.service lb:events'e
// PUBLISH eder → HER İKİ instance'ın abonesi alır → clientB (inst2) olayı görür.
// Bu, @socket.io/redis-adapter olmadan cross-instance yayının çalıştığını ispatlar.

const tsxCli = fileURLToPath(new URL("../node_modules/tsx/dist/cli.mjs", import.meta.url));
const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));

function startInstance(port: number): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [tsxCli, entry], {
      env: { ...process.env, PORT: String(port) },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const timer = setTimeout(() => reject(new Error(`instance :${port} boot timeout`)), 15000);
    child.stdout.on("data", (buf: Buffer) => {
      if (buf.toString().includes("API listening")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.on("exit", (code) => reject(new Error(`instance :${port} exited early (${code})`)));
  });
}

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
  const inst1 = await startInstance(4101);
  const inst2 = await startInstance(4102);
  console.log("[scale] iki API instance ayakta (:4101, :4102, ortak Redis)");

  // Windows'ta process.exit() child pipe'ları kapanırken yarışırsa libuv assertion
  // atar; önce stdout listener'larını sök, sonra öldür, kısa bir tick sonra çık.
  const cleanup = () => {
    inst1.stdout?.removeAllListeners();
    inst2.stdout?.removeAllListeners();
    inst1.removeAllListeners();
    inst2.removeAllListeners();
    inst1.kill();
    inst2.kill();
  };
  const exitAfterCleanup = (code: number) => {
    cleanup();
    setTimeout(() => process.exit(code), 300);
  };

  try {
    const clientA = ioClient("http://localhost:4101", { transports: ["websocket"] });
    const clientB = ioClient("http://localhost:4102", { transports: ["websocket"] });
    await Promise.all([waitFor(clientA, "connect"), waitFor(clientB, "connect")]);
    console.log("[scale] clientA→inst1, clientB→inst2 bağlandı");
    await new Promise((r) => setTimeout(r, 300)); // subscribe'lar otursun

    // inst1 üzerinden gerçek HTTP earn (play-as → token → earn)
    const playRes = await fetch("http://localhost:4101/api/auth/play-as", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    const { token } = (await playRes.json()) as { token: string };

    const crossRecv = waitFor(clientB, "leaderboard:update"); // inst2'deki client dinler
    const t0 = Date.now();
    const earnRes = await fetch("http://localhost:4101/api/score/earn", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: "{}",
    });
    if (!earnRes.ok) throw new Error(`earn failed: ${earnRes.status}`);

    const payload = await crossRecv;
    console.log(`[scale] ✓ inst1 earn → inst2 client aldı: ${Date.now() - t0}ms`, payload);

    clientA.close();
    clientB.close();
    console.log("[scale] FAZ 7 SCALE OK — cross-instance fan-out (Redis kanalı) çalışıyor");
    exitAfterCleanup(0);
  } catch (err) {
    console.error("[scale] FAILED:", err);
    exitAfterCleanup(1);
  }
}

main().catch((err) => {
  console.error("[scale] FAILED:", err);
  process.exit(1);
});
