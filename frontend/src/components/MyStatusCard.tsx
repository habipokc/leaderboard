import { useEffect, useRef, useState } from "react";
import { useMe } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import { avatarColor, initials } from "../lib/format";

// Sol kolonda, clicker'ın hemen altında duran kalıcı "senin durumun" kartı:
// rütbe, skor ve sıra değişince 3 sn'lik ▲/▼ trend oku. Sabit alt şeridin yerine
// kalıcı/akış içi durur (sabit konumlu olmadığı için demo kontrollerini kapatmaz).
export function MyStatusCard() {
  const me = useMe();
  const player = useAuthStore((s) => s.player);
  const rank = me.data?.rank ?? null;
  const score = me.data?.score ?? null;

  const prevRank = useRef<number | null>(null);
  const [trend, setTrend] = useState<"up" | "down" | null>(null);

  // Trend yalnızca rank değişiminden türetilir. Oyuncu değişince App bu bileşeni
  // key={playerId} ile remount eder → prevRank/trend doğal olarak sıfırlanır
  // (play-as sonrası sahte ▲/▼ çıkmaz); ayrı bir reset effect'ine gerek kalmaz.
  useEffect(() => {
    if (rank == null) return;
    const prev = prevRank.current;
    prevRank.current = rank;
    if (prev != null && rank !== prev) {
      setTrend(rank < prev ? "up" : "down"); // küçük rank = daha iyi = yükseliş
      const t = setTimeout(() => setTrend(null), 3000);
      return () => clearTimeout(t);
    }
  }, [rank]);

  if (!player) return null;

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-800/70 px-4 py-3 ring-1 ring-slate-700">
      <span
        className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white"
        style={{ backgroundColor: avatarColor(player.id) }}
        aria-hidden
      >
        {initials(player.username)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-100">
          {player.username}
        </span>
        <span className="text-xs text-slate-500">senin durumun</span>
      </span>
      <span className="flex flex-col items-end leading-tight">
        <span className="flex items-center gap-1">
          <span className="text-sm font-semibold tabular-nums text-slate-300">
            {rank != null ? `#${rank}` : "—"}
          </span>
          {trend && (
            <span
              className={`text-xs ${trend === "up" ? "text-emerald-400" : "text-rose-400"}`}
              title={trend === "up" ? "Sıran yükseldi" : "Sıran düştü"}
            >
              {trend === "up" ? "▲" : "▼"}
            </span>
          )}
        </span>
        <span className="text-xs tabular-nums text-slate-500">
          {score != null ? score.toLocaleString("tr-TR") : ""}
        </span>
      </span>
    </div>
  );
}
