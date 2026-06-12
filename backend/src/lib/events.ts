import { getRedis } from "./redis.js";

export const LB_EVENTS_CHANNEL = "lb:events";

// Tek kanal, ayrımlı mesaj tipleri. Frontend her iki tipi de dinler.
export type LeaderboardEvent =
  | { type: "leaderboard:update"; week: string; ts: number }
  | { type: "week:distributed"; week: string; nextWeek: string; ts: number };

// Olay kaynağı socket DIŞINDA (HTTP earn + worker simülatörü aynı servisi çağırır),
// bu yüzden fan-out için Redis pub/sub domain kanalı kullanıyoruz: PUBLISH herhangi
// bir process'ten çalışır. Yalnızca SUBSCRIBE bağlantıyı abone moduna sokar; normal
// komut bağlantısında PUBLISH sorunsuz. Fire-and-forget — realtime best-effort'tur ve
// earn/dağıtım yazma yolunu ASLA bloklamaz.
export function publishLeaderboardEvent(event: LeaderboardEvent): void {
  void getRedis()
    .publish(LB_EVENTS_CHANNEL, JSON.stringify(event))
    .catch((err) => console.error("lb:events publish failed:", err));
}
