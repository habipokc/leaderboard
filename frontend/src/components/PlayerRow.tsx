import type { LeaderboardRow } from "../lib/types";
import { avatarColor, countryFlag, formatScore, initials } from "../lib/format";
import { RankBadge } from "./RankBadge";

interface PlayerRowProps {
  row: LeaderboardRow;
  onSelect?: (row: LeaderboardRow) => void;
}

// Tek leaderboard satırı — prop-driven, reusable. isMe ise vurgulanır.
export function PlayerRow({ row, onSelect }: PlayerRowProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(row)}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left transition-colors ${
        row.isMe
          ? "bg-indigo-500/15 ring-1 ring-indigo-400/40 hover:bg-indigo-500/20"
          : "hover:bg-slate-800/60"
      }`}
    >
      <RankBadge rank={row.rank} />
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
        style={{ backgroundColor: avatarColor(row.playerId) }}
        aria-hidden
      >
        {initials(row.username)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-medium text-slate-100">{row.username}</span>
          {row.isMe && (
            <span className="rounded bg-indigo-400/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
              sen
            </span>
          )}
        </span>
        <span className="text-xs text-slate-500">
          {countryFlag(row.country)} {row.country}
        </span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums text-slate-200">
        {formatScore(row.score)}
      </span>
    </button>
  );
}
