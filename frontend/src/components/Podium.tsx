import { useTop100, usePool } from "../hooks/useLeaderboard";
import { avatarColor, countryFlag, formatCompactKurus, initials } from "../lib/format";
import type { LeaderboardRow } from "../lib/types";

// Ödül yüzdeleri (backend reward.service ile aynı): 1→%20, 2→%15, 3→%10.
const PRIZE_PCT: Record<number, number> = { 1: 0.2, 2: 0.15, 3: 0.1 };
const STYLE: Record<number, { ring: string; medal: string; order: string }> = {
  1: { ring: "ring-amber-400/50", medal: "🥇", order: "order-2 sm:-mt-4" },
  2: { ring: "ring-slate-300/40", medal: "🥈", order: "order-1" },
  3: { ring: "ring-orange-400/40", medal: "🥉", order: "order-3" },
};

function PodiumCard({ row, poolKurus }: { row: LeaderboardRow; poolKurus?: string }) {
  const s = STYLE[row.rank];
  const prize = poolKurus ? String(Math.floor(Number(poolKurus) * PRIZE_PCT[row.rank])) : null;
  return (
    <div
      className={`flex flex-1 flex-col items-center rounded-2xl bg-slate-800/60 p-4 ring-1 ${s.ring} ${s.order}`}
    >
      <span className="text-2xl">{s.medal}</span>
      <span
        className="mt-2 flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white"
        style={{ backgroundColor: avatarColor(row.playerId) }}
        aria-hidden
      >
        {initials(row.username)}
      </span>
      <span className="mt-2 max-w-full truncate text-sm font-semibold text-slate-100">
        {row.username}
      </span>
      <span className="text-xs text-slate-500">{countryFlag(row.country)}</span>
      <span className="mt-1.5 rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-300">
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
    <div className="flex items-end gap-3">
      {podium.map((row) => (
        <PodiumCard key={row.playerId} row={row} poolKurus={pool.data?.poolKurus} />
      ))}
    </div>
  );
}
