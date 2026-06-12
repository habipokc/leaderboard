import { getRedis } from "../lib/redis.js";
import { getPrisma } from "../lib/prisma.js";
import { lbKey } from "../lib/week.js";
import { getActiveWeekId } from "../lib/current-week.js";

// Jüri demosu için kürate edilmiş giriş noktaları: "rastgele oyuncu" şansa bağlı
// olduğundan değerlendiren kişi sticky-bar / podyum / unranked gibi farklı UI
// durumlarını hiç görmeyebilir. Bu, her durumu temsil eden gerçek playerId'leri
// anlık ZSET'ten çözer (sabit ID gömmeden, ölçekten bağımsız).
export interface DemoProfiles {
  top1: string | null; // 1. sıra — podyum
  mid: string | null; // ortalarda — top100 içi tipik
  outside: string | null; // top100 dışı — sticky rank bar + komşu penceresi
  unranked: string | null; // hiç skoru yok — boş durum
}

async function idAt(week: string, index: number): Promise<string | null> {
  const r = await getRedis().zrevrange(lbKey(week), index, index);
  return r[0] ?? null;
}

export async function sampleDemoPlayers(): Promise<DemoProfiles> {
  const week = await getActiveWeekId();
  const redis = getRedis();
  const total = await redis.zcard(lbKey(week));

  const top1 = total > 0 ? await idAt(week, 0) : null;
  const mid = total > 0 ? await idAt(week, Math.floor(total / 2)) : null;
  const outside = total > 100 ? await idAt(week, Math.min(150, total - 1)) : null;

  // Unranked: ZSET'te olmayan bir oyuncu. En yeni kayıtlar henüz skorsuz olma
  // ihtimali yüksek; birkaç adayı ZSCORE ile eleyip ilk skorsuzu döndür.
  let unranked: string | null = null;
  const candidates = await getPrisma().player.findMany({
    select: { id: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  for (const c of candidates) {
    if ((await redis.zscore(lbKey(week), c.id)) === null) {
      unranked = c.id;
      break;
    }
  }

  return { top1, mid, outside, unranked };
}
