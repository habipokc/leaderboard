import { getPrisma } from "../lib/prisma.js";
import { getMongo } from "../lib/mongo.js";
import { getDistributionQueue } from "../lib/queue.js";

export interface WatchdogResult {
  healthy: boolean;
  stuckWeeks: string[];
}

// Saf fonksiyon (test edilebilir): hangi haftalar takılı?
// Dağıtım saniyeler sürer ve "distributing" yalnızca claim ile finalize arasında
// geçici bir durumdur. Watchdog dağıtımdan saatler sonra koştuğu için, o anda hâlâ
// "distributing"de olan her hafta = ortada çökmüş, sessizce yarıda kalmış dağıtım.
export function selectStuckWeeks(weeks: { id: string; status: string }[]): string[] {
  return weeks.filter((w) => w.status === "distributing").map((w) => w.id);
}

// Bağımsız sağlık kontrolü: ana dağıtım worker'ından ayrı bir job olarak koşar,
// salt-okunur tespit yapar, kalıcı alarm yazar ve idempotent dağıtımı yeniden
// tetikleyerek kendini onarır (distributeWeek snapshot'tan devam ettiği için güvenli).
export async function runDistributionWatchdog(): Promise<WatchdogResult> {
  const prisma = getPrisma();
  const weeks = await prisma.week.findMany({
    where: { status: "distributing" },
    select: { id: true, status: true },
  });
  const stuck = selectStuckWeeks(weeks);
  if (stuck.length === 0) return { healthy: true, stuckWeeks: [] };

  // 1) Gürültülü log — operatör/alerting bunu görmeli.
  console.error(`[watchdog] stuck distribution(s) detected: ${stuck.join(", ")}`);

  // 2) Kalıcı denetim kaydı (Mongo) — "ne zaman, hangi hafta" izi.
  try {
    const db = await getMongo();
    await db.collection("ops_alerts").insertOne({
      type: "stuck_distribution",
      weeks: stuck,
      detectedAt: new Date(),
      note: "Week left in 'distributing'; re-enqueuing idempotent distribution.",
    });
  } catch (err) {
    console.error("[watchdog] failed to write ops_alert:", err);
  }

  // 3) Kendini onar — dağıtım idempotent olduğu için yeniden tetiklemek güvenli;
  // worker'ın distribution handler'ı snapshot'tan devam edip haftayı tamamlar.
  try {
    await getDistributionQueue().add(
      "watchdog-retry",
      {},
      { jobId: `watchdog-retry-${Date.now()}` },
    );
  } catch (err) {
    console.error("[watchdog] failed to re-enqueue distribution:", err);
  }

  return { healthy: false, stuckWeeks: stuck };
}
