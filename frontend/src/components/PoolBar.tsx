import { useEffect, useState } from "react";
import { usePool } from "../hooks/useLeaderboard";
import { formatCompactKurus, formatCountdown } from "../lib/format";

interface ChipProps {
  label: string;
  value: string;
  accent?: boolean;
}

function StatChip({ label, value, accent }: ChipProps) {
  return (
    <div
      className={`rounded-2xl px-5 py-3 ring-1 ${
        accent ? "bg-indigo-500/10 ring-indigo-400/30" : "bg-slate-800/60 ring-slate-700"
      }`}
    >
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div
        className={`mt-0.5 text-2xl font-bold tabular-nums ${
          accent ? "text-indigo-300" : "text-slate-100"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

// Havuz + haftanın bitişine geri sayım. Geri sayım, sunucudan gelen `endsAt`
// ile her saniye tikleyen `now` farkından türetilir — lokal sapma birikmez,
// React Query 5sn'de bir `endsAt`'ı tazeler.
export function PoolBar() {
  const { data, isLoading } = usePool();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const endsAtMs = data ? new Date(data.endsAt).getTime() : null;
  const remaining = endsAtMs ? Math.max(0, Math.floor((endsAtMs - now) / 1000)) : 0;

  return (
    <div className="flex flex-wrap gap-3">
      <StatChip
        label="Haftalık havuz"
        value={isLoading || !data ? "…" : formatCompactKurus(data.poolKurus)}
        accent
      />
      <StatChip label="Bitişe kalan" value={isLoading || !data ? "…" : formatCountdown(remaining)} />
      <StatChip label="Hafta" value={data?.week ?? "…"} />
    </div>
  );
}
