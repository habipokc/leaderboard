import { useState } from "react";
import { PlayAsBar } from "./components/PlayAsBar";
import { PoolBar } from "./components/PoolBar";
import { Podium } from "./components/Podium";
import { Leaderboard } from "./components/Leaderboard";
import { EarnButton } from "./components/EarnButton";
import { MyStatusCard } from "./components/MyStatusCard";
import { RewardsModal } from "./components/RewardsModal";
import { DemoControls } from "./components/DemoControls";
import { SelectConfirm } from "./components/SelectConfirm";
import { useAuthStore } from "./store/auth";
import { useRealtimeStore } from "./store/realtime";
import { useRealtimeSync } from "./hooks/useRealtime";

export default function App() {
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const playerId = useAuthStore((s) => s.player?.id);
  const hasPlayer = !!playerId;
  const connected = useRealtimeStore((s) => s.connected);
  useRealtimeSync();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Geniş kapsayıcı; iki kolon ~40/60. Kutular sabit yükseklikte (top100 = me-box'ın 2 katı). */}
      <div className="mx-auto flex w-full max-w-[1700px] flex-col px-4 py-5 sm:px-6 lg:py-6">
        <header className="mb-5 shrink-0 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">🏆</span>
              <h1 className="text-lg font-bold tracking-tight">Panteon Leaderboard</h1>
              <span
                className="flex items-center gap-1 text-[10px] font-medium text-slate-400"
                title={connected ? "Socket bağlı — anlık güncelleme" : "Polling fallback (5sn)"}
              >
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    connected ? "animate-pulse bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                {connected ? "CANLI" : "POLL"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DemoControls />
              <button
                type="button"
                onClick={() => setRewardsOpen(true)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Geçen hafta
              </button>
            </div>
          </div>

          <PlayAsBar />
        </header>

        {hasPlayer ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(340px,2fr)_3fr] lg:items-start">
            {/* Sol: clicker sütunu */}
            <div className="flex flex-col gap-5">
              <Podium />
              <PoolBar />
              <div className="flex items-center justify-center py-2">
                <EarnButton />
              </div>
              <MyStatusCard key={playerId} />
            </div>
            {/* Sağ: tablo panosu (kutular içten kaydırma) */}
            <div>
              <Leaderboard />
            </div>
          </div>
        ) : (
          <main>
            <Leaderboard />
          </main>
        )}
      </div>

      <SelectConfirm />
      <RewardsModal open={rewardsOpen} onClose={() => setRewardsOpen(false)} />
    </div>
  );
}
