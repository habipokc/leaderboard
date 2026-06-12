import { useState } from "react";
import { usePlayAs } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import { avatarColor, countryFlag, initials } from "../lib/format";

// Play-as kontrol çubuğu: rastgele oyuncu veya ID ile giriş + aktif oyuncu rozeti.
export function PlayAsBar() {
  const player = useAuthStore((s) => s.player);
  const playAs = usePlayAs();
  const [id, setId] = useState("");

  const submitId = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = id.trim();
    if (trimmed) playAs.mutate(trimmed);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => playAs.mutate(undefined)}
          disabled={playAs.isPending}
          className="rounded-lg bg-indigo-500 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-50"
        >
          {playAs.isPending ? "…" : "Rastgele oyuncu"}
        </button>
        <form onSubmit={submitId} className="flex items-center gap-2">
          <input
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="Oyuncu ID"
            className="w-40 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={playAs.isPending || !id.trim()}
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40"
          >
            Gir
          </button>
        </form>
      </div>

      {player && (
        <div className="ml-auto flex items-center gap-2.5 rounded-full bg-slate-800/80 py-1.5 pl-1.5 pr-4 ring-1 ring-slate-700">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white"
            style={{ backgroundColor: avatarColor(player.id) }}
            aria-hidden
          >
            {initials(player.username)}
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-medium text-slate-100">{player.username}</span>
            <span className="block text-xs text-slate-500">
              {countryFlag(player.country)} {player.country}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
