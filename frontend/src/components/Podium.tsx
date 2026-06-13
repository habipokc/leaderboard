import { useTop100, usePool } from "../hooks/useLeaderboard";
import { avatarColor, countryFlag, formatCompactKurus, initials } from "../lib/format";
import type { LeaderboardRow } from "../lib/types";

// Ödül yüzdeleri (backend reward.service ile aynı): 1→%20, 2→%15, 3→%10.
const PRIZE_PCT: Record<number, number> = { 1: 0.2, 2: 0.15, 3: 0.1 };

// Kürsü: ortak tabana oturan, eşit genişlikte, farklı yükseklikte 3 kutu.
// Soldan sağa dizilim 2 · 1 · 3 (order), yükseklik 1 > 2 > 3 (staircase).
const STYLE: Record<number, { ring: string; medal: string; order: string; height: string }> = {
  1: { ring: "ring-amber-400/50", medal: "🥇", order: "order-2", height: "h-44" },
  2: { ring: "ring-slate-300/40", medal: "🥈", order: "order-1", height: "h-36" },
  3: { ring: "ring-orange-400/40", medal: "🥉", order: "order-3", height: "h-28" },
};

function PodiumCard({ row, poolKurus }: { row: LeaderboardRow; poolKurus?: string }) {
  const s = STYLE[row.rank];
  const prize = poolKurus ? String(Math.floor(Number(poolKurus) * PRIZE_PCT[row.rank])) : null;
  return (
    <div
      className={`flex flex-1 flex-col items-center rounded-t-2xl bg-slate-800/60 px-2 pt-3 ring-1 ${s.ring} ${s.order} ${s.height}`}
    >
      <span className="text-2xl">{s.medal}</span>
      <span
        className="mt-1 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
        style={{ backgroundColor: avatarColor(row.playerId) }}
        aria-hidden
      >
        {initials(row.username)}
      </span>
      <span className="mt-1 w-full truncate text-center text-xs font-semibold text-slate-100">
        {row.username}
      </span>
      <span className="text-[10px] text-slate-500">{countryFlag(row.country)}</span>
      <span className="mt-auto mb-2 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
        {prize ? formatCompactKurus(prize) : `%${PRIZE_PCT[row.rank] * 100}`}
      </span>
    </div>
  );
}

export function Podium() {
  const top = useTop100();
  const pool = usePool();
  const podium = (top.data ?? []).slice(0, 3);
  if (podium.length < 3) return null;

  return (
    <div className="flex items-end justify-center gap-2">
      {podium.map((row) => (
        <PodiumCard key={row.playerId} row={row} poolKurus={pool.data?.poolKurus} />
      ))}
    </div>
  );
}
