// 2 harfli ülke kodunu bayrak emoji'sine çevirir (regional indicator).
export function countryFlag(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return "🏳️";
  const base = 0x1f1e6;
  const upper = code.toUpperCase();
  return String.fromCodePoint(
    base + (upper.charCodeAt(0) - 65),
    base + (upper.charCodeAt(1) - 65),
  );
}

// Kullanıcı adından avatar baş harfleri.
export function initials(username: string): string {
  const parts = username.replace(/[^a-zA-Z0-9]/g, " ").trim().split(/\s+/);
  return (parts[0]?.[0] ?? "?").concat(parts[1]?.[0] ?? "").toUpperCase();
}

// id'den deterministik HSL renk (avatar arka planı) — aynı oyuncu hep aynı renk.
export function avatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 360;
  return `hsl(${hash} 55% 45%)`;
}

const compact = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("tr-TR");

export function formatScore(score: number): string {
  return full.format(score);
}

// Kuruş (integer) → "₺1.234,56" gibi okunur tutar.
export function formatKurus(kurusStr: string): string {
  const kurus = Number(kurusStr);
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(kurus / 100);
}

export function formatCompactKurus(kurusStr: string): string {
  return `₺${compact.format(Number(kurusStr) / 100)}`;
}

// saniye → "2g 5s 30d" geri sayım metni.
export function formatCountdown(totalSeconds: number): string {
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (d > 0) return `${d}g ${h}s ${m}d`;
  if (h > 0) return `${h}s ${m}d ${s}sn`;
  return `${m}d ${s}sn`;
}
