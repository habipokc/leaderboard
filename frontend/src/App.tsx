import { useState } from "react";
import { PlayAsBar } from "./components/PlayAsBar";
import { PoolBar } from "./components/PoolBar";
import { Podium } from "./components/Podium";
import { Leaderboard } from "./components/Leaderboard";
import { EarnButton } from "./components/EarnButton";
import { RewardsModal } from "./components/RewardsModal";
import { DemoControls } from "./components/DemoControls";
import { useAuthStore } from "./store/auth";

export default function App() {
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const hasPlayer = useAuthStore((s) => !!s.player);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <header className="mb-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl">🏆</span>
              <h1 className="text-lg font-bold tracking-tight">Panteon Leaderboard</h1>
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
          {hasPlayer && (
            <>
              <PoolBar />
              <div className="flex justify-end">
                <EarnButton />
              </div>
              <Podium />
            </>
          )}
        </header>

        <main>
          <Leaderboard />
        </main>

        <DemoControls />
      </div>

      <RewardsModal open={rewardsOpen} onClose={() => setRewardsOpen(false)} />
    </div>
  );
}
