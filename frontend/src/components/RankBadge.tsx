interface RankBadgeProps {
  rank: number;
}

// İlk 3 için madalya rengi, gerisi için sade numara. Prop-driven, reusable.
const MEDAL: Record<number, string> = {
  1: "bg-amber-400/20 text-amber-300 ring-amber-400/40",
  2: "bg-slate-300/20 text-slate-200 ring-slate-300/40",
  3: "bg-orange-500/20 text-orange-300 ring-orange-500/40",
};

export function RankBadge({ rank }: RankBadgeProps) {
  const style = MEDAL[rank] ?? "bg-slate-700/40 text-slate-400 ring-slate-600/40";
  return (
    <span
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums ring-1 ${style}`}
    >
      {rank}
    </span>
  );
}
