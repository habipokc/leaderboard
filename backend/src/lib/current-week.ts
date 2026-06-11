import { getRedis } from "./redis.js";
import { weekId } from "./week.js";

export const CURRENT_WEEK_KEY = "current_week";

// Suffix-increment: "2026-W24" -> "2026-W24-2" -> "2026-W24-3"
// Approach A: takvim haftasından kopuk, tekrarlanabilir döngü id'leri üretir.
export function nextWeekId(currentId: string): string {
  const match = currentId.match(/^(.*)-(\d+)$/);
  if (match) {
    const [, base, suffix] = match;
    return `${base}-${Number(suffix) + 1}`;
  }
  return `${currentId}-2`;
}

export async function getActiveWeekId(): Promise<string> {
  const cached = await getRedis().get(CURRENT_WEEK_KEY);
  return cached ?? weekId();
}

export async function setActiveWeekId(id: string): Promise<void> {
  await getRedis().set(CURRENT_WEEK_KEY, id);
}
