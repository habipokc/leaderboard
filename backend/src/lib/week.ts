// ISO-8601 hafta hesabı: hafta Pazartesi başlar; bir hafta, Perşembe'sinin
// düştüğü yıla aittir (bu yüzden 29 Aralık 2025 → 2026-W01 olabilir).
export function isoWeekOf(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7; // Pazartesi=1 ... Pazar=7
  d.setUTCDate(d.getUTCDate() + 4 - day); // haftanın Perşembe'sine git
  const year = d.getUTCFullYear();
  const yearStart = Date.UTC(year, 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return { year, week };
}

export function weekId(date: Date = new Date()): string {
  const { year, week } = isoWeekOf(date);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

// Hash-tag `{id}`: Redis Cluster'da slot, ilk `{...}` içindeki kısımdan hesaplanır.
// Aynı haftanın lb/pool/cache anahtarları aynı tag'i taşır → aynı slot'a düşer; böylece
// earn pipeline'ı (zincrby+incrby) ve dağıtımdaki çok-anahtarlı DEL CROSSSLOT vermez.
export const lbKey = (id: string = weekId()): string => `lb:{${id}}`;
export const poolKey = (id: string = weekId()): string => `pool:{${id}}`;

// Haftanın bitiş anı: bir sonraki Pazartesi 00:00 UTC (exclusive sınır).
export function weekEndUtc(date: Date = new Date()): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + (8 - day));
  return d;
}
