import { useState } from "react";
import { PlayAsBar } from "./components/PlayAsBar";
import { PoolBar } from "./components/PoolBar";
import { Podium } from "./components/Podium";
import { Leaderboard } from "./components/Leaderboard";
import { EarnButton } from "./components/EarnButton";
import { MyStatusCard } from "./components/MyStatusCard";
import { RewardsModal } from "./components/RewardsModal";
import { DemoControls } from "./components/DemoControls";
import { useAuthStore } from "./store/auth";
import { useRealtimeStore } from "./store/realtime";
import { useRealtimeSync } from "./hooks/useRealtime";

export default function App() {
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const hasPlayer = useAuthStore((s) => !!s.player);
  const connected = useRealtimeStore((s) => s.connected);
  useRealtimeSync();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        <header className="mb-8 space-y-6">
          <div className="flex items-center justify-between">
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
            <button
              type="button"
              onClick={() => setRewardsOpen(true)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Geçen hafta
            </button>
          </div>

          <PlayAsBar />
        </header>

        {hasPlayer ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(300px,380px)_1fr]">
            <div className="space-y-6">
              <Podium />
              <PoolBar />
              <div className="flex justify-center py-2">
                <EarnButton />
              </div>
              <MyStatusCard />
            </div>
            <main>
              <Leaderboard />
            </main>
          </div>
        ) : (
          <main>
            <Leaderboard />
          </main>
        )}

        <DemoControls />
      </div>

      <RewardsModal open={rewardsOpen} onClose={() => setRewardsOpen(false)} />
    </div>
  );
}
