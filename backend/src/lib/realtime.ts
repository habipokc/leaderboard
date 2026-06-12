import type { Server as HttpServer } from "node:http";
import { Server as IOServer } from "socket.io";
import { getRedis } from "./redis.js";
import { LB_EVENTS_CHANNEL, type LeaderboardEvent } from "./events.js";

let io: IOServer | undefined;

// Socket.IO sunucusunu mevcut HTTP server'a bağlar ve lb:events kanalına abone bir
// köprü kurar.
//
// Çoklu-instance fan-out: earn/dağıtım servisleri lb:events'e PUBLISH eder (HTTP API
// VEYA worker process'inden). HER API instance'ı KENDİ duplicate subscriber bağlantısına
// sahiptir ve mesajı YALNIZCA kendi bağlı client'larına yeniden yayar. Redis kanalı
// cross-instance dağıtımı sağladığı için `--scale api=2` @socket.io/redis-adapter'a
// gerek kalmadan çalışır — her client tam olarak bir instance'a bağlı olduğundan çift
// emit oluşmaz. (Adapter alternatifi worker-kaynaklı olayları taşımak için yine ekstra
// bir köprü gerektirirdi; bkz. learn/faz7.)
export function initRealtime(httpServer: HttpServer): IOServer {
  const corsOrigin = (process.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((o) => o.trim());

  io = new IOServer(httpServer, { cors: { origin: corsOrigin } });

  const sub = getRedis().duplicate();
  void sub.subscribe(LB_EVENTS_CHANNEL).catch((err) => {
    console.error("lb:events subscribe failed:", err);
  });
  sub.on("message", (_channel, raw) => {
    try {
      const event = JSON.parse(raw) as LeaderboardEvent;
      io?.emit(event.type, event);
    } catch (err) {
      console.error("lb:events parse failed:", err);
    }
  });

  return io;
}
