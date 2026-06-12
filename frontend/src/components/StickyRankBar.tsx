import { useEffect, useRef, useState } from "react";
import { useMe } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import { avatarColor, initials } from "../lib/format";

// Top100 dışındaki oyuncu için ekrana sabit "buradasın" şeridi: liste kayarken bile
// kendi sırası görünür kalır (idle/clicker'da "bir tık daha yüksel" motivasyonu).
// Sıra değişince 3 sn'lik trend oku (▲ yükseldi / ▼ düştü) gösterir.
export function StickyRankBar() {
  const me = useMe();
  const player = useAuthStore((s) => s.player);
  const rank = me.data?.rank ?? null;
  const inTop = me.data?.inTop100 ?? false;

  const prevRank = useRef<number | null>(null);
  const [trend, setTrend] = useState<"up" | "down" | null>(null);

  // Oyuncu değişince geçmişi sıfırla — play-as sonrası sahte trend oku çıkmasın.
  useEffect(() => {
    prevRank.current = null;
    setTrend(null);
  }, [player?.id]);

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

  if (!player || rank == null || inTop) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="flex w-full max-w-2xl items-center gap-3 rounded-2xl bg-slate-800/95 px-4 py-3 shadow-xl ring-1 ring-slate-700 backdrop-blur">
        <span className="text-sm font-semibold tabular-nums text-slate-400">#{rank}</span>
        {trend && (
          <span
            className={`text-xs ${trend === "up" ? "text-emerald-400" : "text-rose-400"}`}
            title={trend === "up" ? "Sıran yükseldi" : "Sıran düştü"}
          >
            {trend === "up" ? "▲" : "▼"}
          </span>
        )}
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{ backgroundColor: avatarColor(player.id) }}
          aria-hidden
        >
          {initials(player.username)}
        </span>
        <span className="flex-1 truncate text-sm font-medium text-slate-100">{player.username}</span>
        <span className="tabular-nums text-sm text-slate-300">
          {(me.data?.score ?? 0).toLocaleString("tr-TR")}
        </span>
        <span className="text-xs font-medium text-indigo-300">sen</span>
      </div>
    </div>
  );
}
