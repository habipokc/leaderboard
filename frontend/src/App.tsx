import { PlayAsBar } from "./components/PlayAsBar";
import { PoolBar } from "./components/PoolBar";
import { Leaderboard } from "./components/Leaderboard";

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <header className="mb-8 space-y-6">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏆</span>
            <h1 className="text-lg font-bold tracking-tight">Panteon Leaderboard</h1>
          </div>
          <PlayAsBar />
          <PoolBar />
        </header>
        <main>
          <Leaderboard />
        </main>
      </div>
    </div>
  );
}
